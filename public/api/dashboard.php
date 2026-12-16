<?php
require_once '../../php/db.php';

header('Content-Type: application/json');

$database = new Database();
$db = $database->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $metrics = [];
        
        // Total Billed (sum of all invoice total amounts)
        $stmt = $db->prepare("SELECT SUM(total_amount) as total FROM invoices");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $metrics['totalBilled'] = floatval($res['total'] ?? 0);
        
        // Total Received (sum of all payments)
        $stmt = $db->prepare("SELECT SUM(amount) as total FROM payments");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $metrics['totalReceived'] = floatval($res['total'] ?? 0);
        
        // Total Outstanding: Canonical sum of the latest invoice's due_amount per client
        $stmt = $db->prepare("SELECT client_id, due_amount, invoice_date, id FROM invoices ORDER BY invoice_date DESC, id DESC");
        $stmt->execute();
        $allInvs = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $latestDueByClient = [];
        foreach ($allInvs as $inv) {
            $cId = $inv['client_id'];
            if (!isset($latestDueByClient[$cId])) {
                $latestDueByClient[$cId] = floatval($inv['due_amount'] ?? 0);
            }
        }
        $metrics['totalOutstanding'] = array_sum($latestDueByClient);
        
        // Total Profit: Total Received - (sum of actual_cost from invoice_items for paid/partial invoices)
        $stmt = $db->prepare("
            SELECT 
                COALESCE(SUM(ii.actual_cost), 0) as totalActualCost
            FROM invoice_items ii
            INNER JOIN invoices i ON ii.invoice_id = i.id
            WHERE i.status IN ('Paid', 'Partial')
        ");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $totalActualCost = floatval($res['totalActualCost'] ?? 0);
        $metrics['totalProfit'] = $metrics['totalReceived'] - $totalActualCost;
        
        // Client Count
        $stmt = $db->prepare("SELECT COUNT(*) as count FROM clients");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $metrics['clientCount'] = intval($res['count'] ?? 0);
        
        // Invoice Count
        $stmt = $db->prepare("SELECT COUNT(*) as count FROM invoices");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $metrics['invoiceCount'] = intval($res['count'] ?? 0);
        
        // Pending Invoices (status = Pending or Partial or Overdue)
        $stmt = $db->prepare("SELECT COUNT(*) as count FROM invoices WHERE status IN ('Pending', 'Partial', 'Overdue')");
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        $metrics['pendingInvoices'] = intval($res['count'] ?? 0);
        
        echo json_encode($metrics);
        break;
}
?>
