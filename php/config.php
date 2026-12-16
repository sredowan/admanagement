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

// Prevent browser, proxy, or LiteSpeed from caching API responses
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");
header("Expires: 0");

// CORS Configuration
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-HTTP-Method-Override, Cache-Control, Pragma");

// Handle preflight requests
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

/**
 * Resolves the effective HTTP method, supporting method tunneling via POST
 * (?_method=PUT|PATCH|DELETE or X-HTTP-Method-Override) for shared hosts
 * whose WAF / FastCGI blocks or strips PUT/PATCH/DELETE request bodies.
 */
function get_request_method(): string {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if ($method === 'POST') {
        if (!empty($_GET['_method'])) {
            return strtoupper((string)$_GET['_method']);
        }
        if (!empty($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'])) {
            return strtoupper((string)$_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE']);
        }
    }
    return $method;
}

/**
 * Extracts a record ID from ?id=..., PATH_INFO, or REQUEST_URI path.
 */
function get_request_id(string $endpoint = ''): ?string {
    if (!empty($_GET['id'])) {
        return trim((string)$_GET['id']);
    }
    if (!empty($_SERVER['PATH_INFO'])) {
        $parts = explode('/', trim((string)$_SERVER['PATH_INFO'], '/'));
        $candidate = end($parts);
        if ($candidate && $candidate !== 'api' && $candidate !== $endpoint && $candidate !== "$endpoint.php") {
            return $candidate;
        }
    }
    if (!empty($_SERVER['REQUEST_URI'])) {
        $path = parse_url((string)$_SERVER['REQUEST_URI'], PHP_URL_PATH);
        if ($path) {
            $parts = explode('/', trim($path, '/'));
            $candidate = end($parts);
            if ($candidate && $candidate !== 'api' && $candidate !== $endpoint && $candidate !== "$endpoint.php" && strpos($candidate, '.php') === false) {
                return $candidate;
            }
        }
    }
    return null;
}
?>
