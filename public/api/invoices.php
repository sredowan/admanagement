<?php
require_once '../../php/db.php';

header('Content-Type: application/json');

$database = new Database();
$db = $database->getConnection();
$method = get_request_method();

function generate_uuid() {
    return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff),
        mt_rand(0, 0x0fff) | 0x4000, mt_rand(0, 0x3fff) | 0x8000,
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
    );
}

switch ($method) {
    case 'GET':
        // We need to return invoices WITH items for list view if frontend expects it
        // Or handle /api/invoices/:id
        $id = get_request_id('invoices');

        if ($id) {
            $stmt = $db->prepare("SELECT * FROM invoices WHERE id = ?");
            $stmt->execute([$id]);
            $invoice = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($invoice) {
                // Get Items
                $stmtItems = $db->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
                $stmtItems->execute([$id]);
                $invoice['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
                echo json_encode($invoice);
            } else {
                http_response_code(404);
                echo json_encode(["message" => "Invoice not found"]);
            }
        } else {
            // List all
            // Ideally we should limit or paginate,/ but let's match current implementation
             $stmt = $db->prepare("SELECT * FROM invoices ORDER BY invoice_date DESC");
             $stmt->execute();
             $invoices = $stmt->fetchAll(PDO::FETCH_ASSOC);
             
             // The storage.ts implementation loads items for ALL invoices in the list.
             // This is heavy but we must match it or frontend breaks.
             foreach ($invoices as &$inv) {
                 $stmtItems = $db->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
                 $stmtItems->execute([$inv['id']]);
                 $inv['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
             }
             echo json_encode($invoices);
        }
        break;

    case 'POST':
        $rawInput = json_decode(file_get_contents("php://input"));
        $id = generate_uuid();
        
        $invData = isset($rawInput->invoice) ? $rawInput->invoice : $rawInput;
        $items = isset($rawInput->items) && is_array($rawInput->items) ? $rawInput->items : [];
        $adCostIds = isset($rawInput->adCostIds) && is_array($rawInput->adCostIds) ? $rawInput->adCostIds : [];
        $previousInvoiceId = $rawInput->previousInvoiceId ?? null;
        
        try {
            $db->beginTransaction();
            
            $subtotal = 0;
            $newChargesSubtotal = 0;
            $hasPreviousDue = false;

            // First insert basic invoice record
            $sql = "INSERT INTO invoices (id, invoice_number, client_id, invoice_date, period_start, period_end, status, subtotal, vat_amount, total_amount, paid_amount, due_amount, fb_dollar_rate, supplier_dollar_rate, bkash_fee_percent, include_bkash_fee, markup_percent, vat_percent, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
            $stmt = $db->prepare($sql);
            
            $stmt->execute([
                $id,
                $invData->invoiceNumber,
                $invData->clientId,
                $invData->invoiceDate,
                $invData->periodStart,
                $invData->periodEnd,
                $invData->status ?? 'Pending',
                0, 0, 0, 0, 0, // Calculated fields updated below
                $invData->fbDollarRate ?? 122,
                $invData->supplierDollarRate ?? 128,
                $invData->bkashFeePercent ?? 1.8,
                !empty($invData->includeBkashFee) ? 1 : 0,
                $invData->markupPercent ?? 20,
                $invData->vatPercent ?? 0,
                $invData->notes ?? null
            ]);

            // Insert invoice items
            $itemSql = "INSERT INTO invoice_items (id, invoice_id, item_type, description, actual_cost, amount, date, platform, ad_cost_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
            $itemStmt = $db->prepare($itemSql);

            foreach ($items as $item) {
                $itemId = generate_uuid();
                $itemAmount = floatval($item->amount ?? 0);
                $itemCost = floatval($item->actualCost ?? 0);
                $itemType = $item->itemType ?? 'Misc';
                
                $itemStmt->execute([
                    $itemId,
                    $id,
                    $itemType,
                    $item->description ?? $itemType,
                    $itemCost,
                    $itemAmount,
                    $item->date ?? null,
                    $item->platform ?? null,
                    $item->adCostId ?? null
                ]);

                $subtotal += $itemAmount;
                if ($itemType !== 'PreviousDue') {
                    $newChargesSubtotal += $itemAmount;
                } else {
                    $hasPreviousDue = true;
                }
            }

            // Mark ad costs as invoiced
            if (!empty($adCostIds)) {
                $placeholders = implode(',', array_fill(0, count($adCostIds), '?'));
                $adParams = array_merge([$id], $adCostIds);
                $adStmt = $db->prepare("UPDATE ad_costs SET invoiced = 1, invoice_id = ? WHERE id IN ($placeholders)");
                $adStmt->execute($adParams);
            }

            // VAT applies only to new charges (not to rolled forward dues)
            $vatPercent = floatval($invData->vatPercent ?? 0);
            $vatAmount = $newChargesSubtotal * ($vatPercent / 100);
            $totalAmount = $subtotal + $vatAmount;

            $includeBkashFee = !empty($invData->includeBkashFee);
            $bkashFeePercent = floatval($invData->bkashFeePercent ?? 1.8);
            if ($includeBkashFee) {
                $bkashFee = $subtotal * ($bkashFeePercent / 100);
                $totalAmount += $bkashFee;
            }

            $dueAmount = $totalAmount;

            // Update calculated totals on the invoice
            $updateSql = "UPDATE invoices SET subtotal = ?, vat_amount = ?, total_amount = ?, due_amount = ? WHERE id = ?";
            $updateStmt = $db->prepare($updateSql);
            $updateStmt->execute([$subtotal, $vatAmount, $totalAmount, $dueAmount, $id]);

            // If a previous invoice was rolled into this invoice, clear its remaining due
            if ($previousInvoiceId && $hasPreviousDue) {
                $prevStmt = $db->prepare("SELECT notes FROM invoices WHERE id = ?");
                $prevStmt->execute([$previousInvoiceId]);
                $prevInv = $prevStmt->fetch(PDO::FETCH_ASSOC);

                if ($prevInv !== false) {
                    $oldNotes = $prevInv['notes'] ?? '';
                    $newNotes = $oldNotes
                        ? $oldNotes . "\n[Due balance rolled forward into invoice " . $invData->invoiceNumber . "]"
                        : "[Due balance rolled forward into invoice " . $invData->invoiceNumber . "]";
                    
                    $clearStmt = $db->prepare("UPDATE invoices SET due_amount = 0, status = 'Paid', notes = ? WHERE id = ?");
                    $clearStmt->execute([$newNotes, $previousInvoiceId]);
                }
            }
            
            $db->commit();
            
            // Return updated invoice
            $invStmt = $db->prepare("SELECT * FROM invoices WHERE id = ?");
            $invStmt->execute([$id]);
            $createdInvoice = $invStmt->fetch(PDO::FETCH_ASSOC);
            
            echo json_encode($createdInvoice);
        } catch (Exception $e) {
            $db->rollBack();
            http_response_code(500);
            echo json_encode(["message" => "Error creating invoice: " . $e->getMessage()]);
        }
        break;
        
    case 'PATCH':
    case 'PUT':
         $id = get_request_id('invoices');

         if (!$id) {
             http_response_code(400);
             echo json_encode(["message" => "ID is required"]);
             exit();
         }

         $data = json_decode(file_get_contents("php://input"));

         // Full edit coming from the invoice editor. This branch did not exist
         // before, so saving an edited invoice reported success while leaving
         // items, linked ad costs and totals completely untouched.
         if (!empty($data->fullUpdate)) {
             $invData = $data->invoice ?? null;
             $items = isset($data->items) && is_array($data->items) ? $data->items : [];
             $adCostIds = isset($data->adCostIds) && is_array($data->adCostIds) ? $data->adCostIds : [];

             if (!$invData) {
                 http_response_code(400);
                 echo json_encode(["message" => "invoice payload is required for fullUpdate"]);
                 exit();
             }

             try {
                 $db->beginTransaction();

                 // 1. Update the invoice's editable fields
                 $updSql = "UPDATE invoices SET client_id = ?, invoice_date = ?, period_start = ?, period_end = ?, status = ?, fb_dollar_rate = ?, supplier_dollar_rate = ?, bkash_fee_percent = ?, include_bkash_fee = ?, markup_percent = ?, vat_percent = ?, notes = ? WHERE id = ?";
                 $updStmt = $db->prepare($updSql);
                 $updStmt->execute([
                     $invData->clientId,
                     $invData->invoiceDate,
                     $invData->periodStart,
                     $invData->periodEnd,
                     $invData->status ?? 'Pending',
                     $invData->fbDollarRate ?? 122,
                     $invData->supplierDollarRate ?? 128,
                     $invData->bkashFeePercent ?? 1.8,
                     !empty($invData->includeBkashFee) ? 1 : 0,
                     $invData->markupPercent ?? 20,
                     $invData->vatPercent ?? 0,
                     $invData->notes ?? null,
                     $id
                 ]);

                 // 2. Relink ad costs: drop the ones removed, attach the current set
                 if (!empty($adCostIds)) {
                     $placeholders = implode(',', array_fill(0, count($adCostIds), '?'));

                     $unlinkStmt = $db->prepare("UPDATE ad_costs SET invoiced = 0, invoice_id = NULL WHERE invoice_id = ? AND id NOT IN ($placeholders)");
                     $unlinkStmt->execute(array_merge([$id], $adCostIds));

                     $linkStmt = $db->prepare("UPDATE ad_costs SET invoiced = 1, invoice_id = ? WHERE id IN ($placeholders)");
                     $linkStmt->execute(array_merge([$id], $adCostIds));
                 } else {
                     $unlinkStmt = $db->prepare("UPDATE ad_costs SET invoiced = 0, invoice_id = NULL WHERE invoice_id = ?");
                     $unlinkStmt->execute([$id]);
                 }

                 // 3. Replace the invoice items
                 $delItems = $db->prepare("DELETE FROM invoice_items WHERE invoice_id = ?");
                 $delItems->execute([$id]);

                 $itemSql = "INSERT INTO invoice_items (id, invoice_id, item_type, description, actual_cost, amount, date, platform, ad_cost_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
                 $itemStmt = $db->prepare($itemSql);

                 $subtotal = 0;
                 $newChargesSubtotal = 0;

                 foreach ($items as $item) {
                     $itemAmount = floatval($item->amount ?? 0);
                     $itemCost = floatval($item->actualCost ?? 0);
                     $itemType = $item->itemType ?? 'Misc';

                     $itemStmt->execute([
                         generate_uuid(),
                         $id,
                         $itemType,
                         $item->description ?? $itemType,
                         $itemCost,
                         $itemAmount,
                         $item->date ?? null,
                         $item->platform ?? null,
                         $item->adCostId ?? null
                     ]);

                     $subtotal += $itemAmount;
                     if ($itemType !== 'PreviousDue') {
                         $newChargesSubtotal += $itemAmount;
                     }
                 }

                 // 4. Recalculate totals. VAT applies only to new charges, never
                 // to a rolled-forward due that was already taxed on its own
                 // invoice - the same rule POST uses.
                 $vatPercent = floatval($invData->vatPercent ?? 0);
                 $vatAmount = $newChargesSubtotal * ($vatPercent / 100);
                 $totalAmount = $subtotal + $vatAmount;

                 if (!empty($invData->includeBkashFee)) {
                     $bkashFeePercent = floatval($invData->bkashFeePercent ?? 1.8);
                     $totalAmount += $subtotal * ($bkashFeePercent / 100);
                 }

                 // 5. Re-derive paid/due/status from the recorded payments
                 $payStmt = $db->prepare("SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE invoice_id = ?");
                 $payStmt->execute([$id]);
                 $paidAmount = floatval($payStmt->fetchColumn());
                 $dueAmount = max(0, $totalAmount - $paidAmount);

                 $newStatus = $invData->status ?? 'Pending';
                 if ($newStatus !== 'Draft') {
                     if ($totalAmount > 0 && $paidAmount >= $totalAmount - 0.009) {
                         $newStatus = 'Paid';
                         $dueAmount = 0;
                     } elseif ($paidAmount > 0.009) {
                         $newStatus = 'Partial';
                     } elseif ($newStatus === 'Paid' || $newStatus === 'Partial') {
                         $newStatus = 'Pending';
                     }
                 }

                 $totalsStmt = $db->prepare("UPDATE invoices SET subtotal = ?, vat_amount = ?, total_amount = ?, paid_amount = ?, due_amount = ?, status = ? WHERE id = ?");
                 $totalsStmt->execute([$subtotal, $vatAmount, $totalAmount, $paidAmount, $dueAmount, $newStatus, $id]);

                 $db->commit();

                 $invStmt = $db->prepare("SELECT * FROM invoices WHERE id = ?");
                 $invStmt->execute([$id]);
                 $updatedInv = $invStmt->fetch(PDO::FETCH_ASSOC);
                 if ($updatedInv) {
                     $stmtItems = $db->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
                     $stmtItems->execute([$id]);
                     $updatedInv['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
                 }
                 echo json_encode($updatedInv);
             } catch (Exception $e) {
                 $db->rollBack();
                 http_response_code(500);
                 echo json_encode(["message" => "Error updating invoice: " . $e->getMessage()]);
             }
             break;
         }

         // Simple update (status / payment amounts)
         if (isset($data->status) || isset($data->paidAmount) || isset($data->dueAmount)) {
             $fields = [];
             $params = [];

             if (isset($data->status)) { $fields[] = "status=?"; $params[] = $data->status; }
             if (isset($data->paidAmount)) { $fields[] = "paid_amount=?"; $params[] = $data->paidAmount; }
             if (isset($data->dueAmount)) { $fields[] = "due_amount=?"; $params[] = $data->dueAmount; }

             $params[] = $id;
             $sql = "UPDATE invoices SET " . implode(", ", $fields) . " WHERE id=?";
             $stmt = $db->prepare($sql);
             $stmt->execute($params);
         }

         echo json_encode(["message" => "Invoice updated", "success" => true]);
        break;


    case 'DELETE':
         $id = get_request_id('invoices');
         
         if (!$id) {
            http_response_code(400);
            echo json_encode(["message" => "ID is required"]);
            exit();
        }
        
        $db->beginTransaction();
        
        // Delete items first
        $delItems = $db->prepare("DELETE FROM invoice_items WHERE invoice_id = ?");
        $delItems->execute([$id]);
        
        // Unlink ad costs
        $uplink = $db->prepare("UPDATE ad_costs SET invoiced = 0, invoice_id = NULL WHERE invoice_id = ?");
        $uplink->execute([$id]);
        
        // Delete invoice
        $delInv = $db->prepare("DELETE FROM invoices WHERE id = ?");
        $delInv->execute([$id]);
        
        $db->commit();
        echo json_encode(["message" => "Invoice deleted", "success" => true]);
        break;
}
?>
