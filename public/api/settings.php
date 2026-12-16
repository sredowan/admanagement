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
        $stmt = $db->prepare("SELECT * FROM settings");
        $stmt->execute();
        $settings = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($settings);
        break;

    case 'POST':
        $data = json_decode(file_get_contents("php://input"), true);
        if (is_array($data)) {
            foreach ($data as $key => $val) {
                $valStr = is_string($val) ? $val : json_encode($val);
                $check = $db->prepare("SELECT id FROM settings WHERE `key` = ?");
                $check->execute([$key]);
                $row = $check->fetch(PDO::FETCH_ASSOC);
                if ($row) {
                    $up = $db->prepare("UPDATE settings SET `value` = ? WHERE `key` = ?");
                    $up->execute([$valStr, $key]);
                } else {
                    $ins = $db->prepare("INSERT INTO settings (id, `key`, `value`) VALUES (?, ?, ?)");
                    $ins->execute([generate_uuid(), $key, $valStr]);
                }
            }
        }
        $stmt = $db->prepare("SELECT * FROM settings");
        $stmt->execute();
        $settings = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($settings);
        break;
}
?>
