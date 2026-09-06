<?php
// Configuration for Hostinger Environment
//
// Credentials are NOT stored in this file. They come from either:
//   1. php/config.local.php  (gitignored - see config.local.example.php), or
//   2. environment variables (DB_HOST / DB_NAME / DB_USER / DB_PASS).
$localConfig = __DIR__ . '/config.local.php';
$creds = file_exists($localConfig) ? require $localConfig : [];

function config_value(array $creds, string $key, string $envVar): string {
    $value = $creds[$key] ?? getenv($envVar);
    if ($value === false || $value === '' || $value === null) {
        http_response_code(500);
        die(json_encode(['error' => "Database configuration missing: set $envVar or php/config.local.php"]));
    }
    return $value;
}

define('DB_HOST', config_value($creds, 'host', 'DB_HOST'));
define('DB_NAME', config_value($creds, 'name', 'DB_NAME'));
define('DB_USER', config_value($creds, 'user', 'DB_USER'));
define('DB_PASS', config_value($creds, 'pass', 'DB_PASS'));

// CORS Configuration
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}
?>
