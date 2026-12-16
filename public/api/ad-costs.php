<?php
require_once '../../php/db.php';

header('Content-Type: application/json');

$database = new Database();
$db = $database->getConnection();
$method = get_request_method();

function generate_uuid() {
    return sprintf(
        '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
        mt_rand(0, 0xffff), mt_rand(0, 0xffff),
        mt_rand(0, 0xffff),
        mt_rand(0, 0x0fff) | 0x4000,
        mt_rand(0, 0x3fff) | 0x8000,
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
    );
}

switch ($method) {
    case 'GET':
        $id = get_request_id('ad-costs');
        $invoiceId = $_GET['invoiceId'] ?? null;

        if ($id) {
            $stmt = $db->prepare("SELECT * FROM ad_costs WHERE id = ?");
            $stmt->execute([$id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['error' => 'Ad cost not found']);
                exit;
            }
            echo json_encode($row);
            break;
        }

        if ($invoiceId) {
            $stmt = $db->prepare("SELECT * FROM ad_costs WHERE invoice_id = ?");
            $stmt->execute([$invoiceId]);
        } else {
            $stmt = $db->prepare("SELECT * FROM ad_costs ORDER BY date DESC");
            $stmt->execute();
        }

        $adCosts = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($adCosts);
        break;

    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true);

        // Bulk dates entry support: { entries: [...] }
        if (isset($data['entries']) && is_array($data['entries'])) {
            if (count($data['entries']) === 0) {
                http_response_code(400);
                echo json_encode(['error' => 'At least one entry is required']);
                exit;
            }
            $stmt = $db->prepare(
                "INSERT INTO ad_costs (id, client_id, date, platform, campaign_name, spend_bdt, invoiced) VALUES (?, ?, ?, ?, ?, ?, 0)"
            );
            try {
                $db->beginTransaction();
                $created = [];
                foreach ($data['entries'] as $entry) {
                    if (!isset($entry['clientId'], $entry['date'], $entry['spendBdt'], $entry['platform'])) {
                        throw new Exception('Missing required fields in bulk entry');
                    }
                    $newId = generate_uuid();
                    $spend = floatval($entry['spendBdt']);
                    $campaign = $entry['campaignName'] ?? '';
                    $stmt->execute([
                        $newId,
                        $entry['clientId'],
                        $entry['date'],
                        $entry['platform'],
                        $campaign,
                        $spend,
                    ]);
                    $created[] = [
                        'id' => $newId,
                        'client_id' => $entry['clientId'],
                        'date' => $entry['date'],
                        'platform' => $entry['platform'],
                        'campaign_name' => $campaign,
                        'spend_bdt' => $spend,
                        'invoiced' => 0,
                        'invoice_id' => null,
                    ];
                }
                $db->commit();
                http_response_code(201);
                echo json_encode(['entries' => $created, 'count' => count($created)]);
            } catch (Exception $e) {
                if ($db->inTransaction()) {
                    $db->rollBack();
                }
                http_response_code(500);
                echo json_encode(['error' => $e->getMessage()]);
            }
            break;
        }

        if (!isset($data['clientId'], $data['date'], $data['spendBdt'], $data['platform'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing required fields']);
            exit;
        }

        $id = generate_uuid();
        $stmt = $db->prepare(
            "INSERT INTO ad_costs (id, client_id, date, platform, campaign_name, spend_bdt, invoiced) VALUES (?, ?, ?, ?, ?, ?, 0)"
        );

        try {
            $stmt->execute([
                $id,
                $data['clientId'],
                $data['date'],
                $data['platform'],
                $data['campaignName'] ?? '',
                floatval($data['spendBdt']),
            ]);

            $getStmt = $db->prepare("SELECT * FROM ad_costs WHERE id = ?");
            $getStmt->execute([$id]);
            http_response_code(201);
            echo json_encode($getStmt->fetch(PDO::FETCH_ASSOC));
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
        break;

    case 'PATCH':
    case 'PUT':
        $id = get_request_id('ad-costs');
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID is required for update']);
            exit;
        }

        $checkStmt = $db->prepare("SELECT * FROM ad_costs WHERE id = ?");
        $checkStmt->execute([$id]);
        $existing = $checkStmt->fetch(PDO::FETCH_ASSOC);
        if (!$existing) {
            http_response_code(404);
            echo json_encode(['error' => 'Ad cost not found']);
            exit;
        }
        if (intval($existing['invoiced']) === 1) {
            http_response_code(400);
            echo json_encode(['error' => 'Cannot edit an invoiced ad cost']);
            exit;
        }

        $data = json_decode(file_get_contents('php://input'), true) ?: [];
        $fields = [];
        $params = [];

        if (array_key_exists('clientId', $data)) {
            $fields[] = "client_id = ?";
            $params[] = $data['clientId'];
        }
        if (array_key_exists('date', $data)) {
            $fields[] = "date = ?";
            $params[] = $data['date'];
        }
        if (array_key_exists('platform', $data)) {
            $fields[] = "platform = ?";
            $params[] = $data['platform'];
        }
        if (array_key_exists('campaignName', $data)) {
            $fields[] = "campaign_name = ?";
            $params[] = $data['campaignName'] ?? '';
        }
        if (array_key_exists('spendBdt', $data)) {
            $fields[] = "spend_bdt = ?";
            $params[] = floatval($data['spendBdt']);
        }

        if (!empty($fields)) {
            $params[] = $id;
            $upd = $db->prepare("UPDATE ad_costs SET " . implode(", ", $fields) . " WHERE id = ?");
            $upd->execute($params);
        }

        $getStmt = $db->prepare("SELECT * FROM ad_costs WHERE id = ?");
        $getStmt->execute([$id]);
        echo json_encode($getStmt->fetch(PDO::FETCH_ASSOC));
        break;

    case 'DELETE':
        $id = get_request_id('ad-costs');
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID required']);
            exit;
        }

        $checkStmt = $db->prepare("SELECT * FROM ad_costs WHERE id = ?");
        $checkStmt->execute([$id]);
        $existing = $checkStmt->fetch(PDO::FETCH_ASSOC);
        if (!$existing) {
            http_response_code(404);
            echo json_encode(['error' => 'Ad cost not found']);
            exit;
        }
        if (intval($existing['invoiced']) === 1) {
            http_response_code(400);
            echo json_encode(['error' => 'Cannot delete invoiced ad cost']);
            exit;
        }

        $stmt = $db->prepare("DELETE FROM ad_costs WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);
        break;
}
?>
