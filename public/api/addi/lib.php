<?php
declare(strict_types=1);

const ADDI_DATA_DIR = __DIR__ . '/data';

/** Lee una variable de entorno de Hostinger (getenv, $_SERVER o $_ENV). */
function addi_env(string ...$names): string
{
    foreach ($names as $name) {
        foreach ([getenv($name), $_SERVER[$name] ?? null, $_ENV[$name] ?? null, $_SERVER['REDIRECT_' . $name] ?? null] as $v) {
            if (is_string($v) && trim($v) !== '') return trim($v);
        }
    }
    return '';
}

/**
 * Configuración de Addi. Orden:
 * 1) Variables de entorno de Hostinger (ADDI_CLIENT_ID, ADDI_CLIENT_SECRET, …)
 * 2) config.php (opcional, nunca en GitHub)
 */
function addi_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        $fileCfg = is_file($file) ? (array) (require $file) : [];
        $defaults = [
            'environment' => 'production',
            'ally_slug' => 'worldtennis13-ecommerce',
            'store_url' => 'https://worldtenniscali.com',
            'logo_url' => 'https://worldtenniscali.com/og-image.jpg',
            'firebase_project' => 'worldtenniscali-551d9',
            'client_id' => '',
            'client_secret' => '',
            'notify_user' => '',
            'notify_pass' => '',
        ];
        $env = array_filter([
            'client_id' => addi_env('ADDI_CLIENT_ID'),
            // También acepta el nombre con error de tipeo (DDI_…) para no romper lo ya configurado
            'client_secret' => addi_env('ADDI_CLIENT_SECRET', 'DDI_CLIENT_SECRET'),
            'environment' => addi_env('ADDI_ENVIRONMENT'),
            'ally_slug' => addi_env('ADDI_ALLY_SLUG'),
            'notify_user' => addi_env('ADDI_NOTIFY_USER'),
            'notify_pass' => addi_env('ADDI_NOTIFY_PASS'),
        ], static fn($v) => $v !== '');
        $cfg = array_merge($defaults, $fileCfg, $env);
        if ($cfg['client_id'] === '' || $cfg['client_secret'] === '') {
            addi_json([
                'error' => 'Addi no está configurado en el servidor: faltan ADDI_CLIENT_ID y ADDI_CLIENT_SECRET.',
            ], 500);
        }
    }
    return $cfg;
}

function addi_json(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function addi_is_production(): bool
{
    return (addi_config()['environment'] ?? 'production') !== 'staging';
}

/** Petición HTTP sin seguir redirecciones. Devuelve [status, headers, body]. */
function addi_http(string $method, string $url, array $headers = [], ?string $body = null): array
{
    $ch = curl_init($url);
    $respHeaders = [];
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$respHeaders) {
            $parts = explode(':', $line, 2);
            if (count($parts) === 2) {
                $respHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
            }
            return strlen($line);
        },
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $resp = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($resp === false) {
        throw new RuntimeException('Error de conexión: ' . $err);
    }
    return [$status, $respHeaders, (string) $resp];
}

/** Token JWT de Addi (uno nuevo por cada intento de compra, como recomienda Addi). */
function addi_token(): string
{
    $cfg = addi_config();
    $prod = addi_is_production();
    $authUrl = $prod ? 'https://auth.addi.com/oauth/token' : 'https://auth.addi-staging.com/oauth/token';
    $audience = $prod ? 'https://api.addi.com' : 'https://api.staging.addi.com';
    [$status, , $body] = addi_http('POST', $authUrl, ['Content-Type: application/json'], json_encode([
        'audience' => $audience,
        'grant_type' => 'client_credentials',
        'client_id' => $cfg['client_id'],
        'client_secret' => $cfg['client_secret'],
    ]));
    $data = json_decode($body, true);
    if ($status !== 200 || empty($data['access_token'])) {
        throw new RuntimeException('Addi rechazó las credenciales (HTTP ' . $status . ').');
    }
    return (string) $data['access_token'];
}

/** Convierte un valor del API REST de Firestore a PHP. */
function fs_value(array $v)
{
    if (array_key_exists('stringValue', $v)) return $v['stringValue'];
    if (array_key_exists('integerValue', $v)) return (int) $v['integerValue'];
    if (array_key_exists('doubleValue', $v)) return (float) $v['doubleValue'];
    if (array_key_exists('booleanValue', $v)) return (bool) $v['booleanValue'];
    if (array_key_exists('nullValue', $v)) return null;
    if (array_key_exists('mapValue', $v)) {
        $out = [];
        foreach (($v['mapValue']['fields'] ?? []) as $k => $inner) $out[$k] = fs_value($inner);
        return $out;
    }
    if (array_key_exists('arrayValue', $v)) {
        return array_map('fs_value', $v['arrayValue']['values'] ?? []);
    }
    return null;
}

function fs_get_doc(string $path): ?array
{
    $project = addi_config()['firebase_project'];
    $url = "https://firestore.googleapis.com/v1/projects/{$project}/databases/(default)/documents/{$path}";
    [$status, , $body] = addi_http('GET', $url);
    if ($status !== 200) return null;
    $doc = json_decode($body, true);
    $out = [];
    foreach (($doc['fields'] ?? []) as $k => $v) $out[$k] = fs_value($v);
    return $out;
}

/**
 * Precios reales desde el catálogo publicado de la tienda (MySQL, vía /api/catalogo del servidor Node).
 * Se guarda en caché 5 minutos. Devuelve [id => producto].
 */
function addi_catalog(): array
{
    $cache = ADDI_DATA_DIR . '/catalog-cache.json';
    if (is_file($cache) && filemtime($cache) > time() - 300) {
        $data = json_decode((string) file_get_contents($cache), true);
        if (is_array($data) && $data) return $data;
    }
    $url = rtrim((string) addi_config()['store_url'], '/') . '/api/catalogo';
    [$status, , $body] = addi_http('GET', $url, ['Accept: application/json']);
    $cat = json_decode($body, true);
    if ($status !== 200 || !is_array($cat['products'] ?? null)) {
        throw new RuntimeException('No se pudo leer el catálogo de la tienda.');
    }
    $byId = [];
    foreach ($cat['products'] as $p) {
        if (!empty($p['id'])) {
            $byId[$p['id']] = [
                'id' => $p['id'],
                'sku' => $p['sku'] ?? $p['id'],
                'name' => $p['name'] ?? 'Producto',
                'brand' => $p['brand'] ?? '',
                'priceCop' => (int) ($p['priceCop'] ?? 0),
                'image' => $p['thumbnail'] ?? ($p['image'] ?? ''),
            ];
        }
    }
    if (!$byId) throw new RuntimeException('El catálogo está vacío.');
    @file_put_contents($cache, json_encode($byId, JSON_UNESCAPED_UNICODE), LOCK_EX);
    return $byId;
}

function addi_order_file(string $orderId): string
{
    return ADDI_DATA_DIR . '/order-' . preg_replace('/[^A-Za-z0-9_-]/', '', $orderId) . '.json';
}

function addi_read_order(string $orderId): ?array
{
    $f = addi_order_file($orderId);
    if (!is_file($f)) return null;
    $d = json_decode((string) file_get_contents($f), true);
    return is_array($d) ? $d : null;
}

function addi_write_order(string $orderId, array $data): void
{
    if (!is_dir(ADDI_DATA_DIR)) @mkdir(ADDI_DATA_DIR, 0750, true);
    file_put_contents(addi_order_file($orderId), json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
}

function addi_money($n): string
{
    return number_format((float) $n, 1, '.', '');
}
