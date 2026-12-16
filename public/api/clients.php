<?php
require_once '../../php/db.php';

header('Content-Type: application/json');

$database = new Database();
$db = $database->getConnection();
$method = get_request_method();

function generate_uuid() {
    return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
        mt_rand(0, 0xffff), mt_rand(0, 0xffff),
        mt_rand(0, 0xffff),
        mt_rand(0, 0x0fff) | 0x4000,
        mt_rand(0, 0x3fff) | 0x8000,
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
    );
}

switch ($method) {
    case 'GET':
        $id = get_request_id('clients');
        if ($id) {
            $stmt = $db->prepare("SELECT * FROM clients WHERE id = ?");
            $stmt->execute([$id]);
            $client = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$client) {
                http_response_code(404);
                echo json_encode(["message" => "Client not found"]);
                exit();
            }
            echo json_encode($client);
        } else {
            $stmt = $db->prepare("SELECT * FROM clients");
            $stmt->execute();
            $clients = $stmt->fetchAll(PDO::FETCH_ASSOC);
            echo json_encode($clients);
        }
        break;

    case 'POST':
        $data = json_decode(file_get_contents("php://input"));

        if (!isset($data->companyName)) {
            http_response_code(400);
            echo json_encode(["message" => "Company Name is required"]);
            exit();
        }

        $id = generate_uuid();
        $sql = "INSERT INTO clients (id, company_name, contact_person, phone, email, billing_address, default_markup_percent, default_vat_percent, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        $stmt = $db->prepare($sql);

        try {
            $stmt->execute([
                $id,
                $data->companyName,
                $data->contactPerson ?? null,
                $data->phone ?? null,
                $data->email ?? null,
                $data->billingAddress ?? null,
                floatval($data->defaultMarkupPercent ?? 20),
                floatval($data->defaultVatPercent ?? 0),
                $data->notes ?? null
            ]);

            $getStmt = $db->prepare("SELECT * FROM clients WHERE id = ?");
            $getStmt->execute([$id]);
            http_response_code(201);
            echo json_encode($getStmt->fetch(PDO::FETCH_ASSOC));
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["message" => "Error creating client: " . $e->getMessage()]);
        }
        break;

    case 'PATCH':
    case 'PUT':
        $id = get_request_id('clients');
        if (!$id) {
            http_response_code(400);
            echo json_encode(["message" => "ID is required for update"]);
            exit();
        }

        $data = json_decode(file_get_contents("php://input"), true) ?: [];
        $fields = [];
        $params = [];

        if (array_key_exists('companyName', $data)) {
            $fields[] = "company_name = ?";
            $params[] = $data['companyName'];
        }
        if (array_key_exists('contactPerson', $data)) {
            $fields[] = "contact_person = ?";
            $params[] = $data['contactPerson'];
        }
        if (array_key_exists('phone', $data)) {
            $fields[] = "phone = ?";
            $params[] = $data['phone'];
        }
        if (array_key_exists('email', $data)) {
            $fields[] = "email = ?";
            $params[] = $data['email'];
        }
        if (array_key_exists('billingAddress', $data)) {
            $fields[] = "billing_address = ?";
            $params[] = $data['billingAddress'];
        }
        if (array_key_exists('defaultMarkupPercent', $data)) {
            $fields[] = "default_markup_percent = ?";
            $params[] = floatval($data['defaultMarkupPercent']);
        }
        if (array_key_exists('defaultVatPercent', $data)) {
            $fields[] = "default_vat_percent = ?";
            $params[] = floatval($data['defaultVatPercent']);
        }
        if (array_key_exists('notes', $data)) {
            $fields[] = "notes = ?";
            $params[] = $data['notes'];
        }

        if (!empty($fields)) {
            $params[] = $id;
            $sql = "UPDATE clients SET " . implode(", ", $fields) . " WHERE id = ?";
            $stmt = $db->prepare($sql);
            $stmt->execute($params);
        }

        $getStmt = $db->prepare("SELECT * FROM clients WHERE id = ?");
        $getStmt->execute([$id]);
        $updated = $getStmt->fetch(PDO::FETCH_ASSOC);
        if (!$updated) {
            http_response_code(404);
            echo json_encode(["message" => "Client not found"]);
            exit();
        }
        echo json_encode($updated);
        break;

    case 'DELETE':
        $id = get_request_id('clients');
        if (!$id) {
            http_response_code(400);
            echo json_encode(["message" => "ID is required for delete"]);
            exit();
        }
        $stmt = $db->prepare("DELETE FROM clients WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(["message" => "Client deleted", "success" => true]);
        break;
}
?>
