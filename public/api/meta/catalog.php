<?php
// Catálogo de productos para Meta Commerce Manager (Facebook / Instagram Shopping).
// URL para el feed programado: https://worldtenniscali.com/api/meta/catalog.php
// Lee el catálogo de la tienda desde /api/catalogo (base de datos MySQL).
declare(strict_types=1);

const META_PROJECT = 'worldtenniscali-551d9';
const META_STORE_URL = 'https://worldtenniscali.com';
const META_REGULAR_PRICE = 250000; // precio normal (tachado) de la promoción
const META_PROMO_PRICE = 150000;   // precio de promoción
const META_CACHE = __DIR__ . '/data/catalog.csv';
const META_CACHE_TTL = 1800;       // 30 minutos

function meta_fail(string $msg): void
{
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo $msg;
    exit;
}

function meta_get(string $url): ?array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($body === false || $status !== 200) return null;
    $j = json_decode((string) $body, true);
    return is_array($j) ? $j : null;
}

function meta_val(array $v)
{
    if (array_key_exists('stringValue', $v)) return $v['stringValue'];
    if (array_key_exists('integerValue', $v)) return (int) $v['integerValue'];
    if (array_key_exists('doubleValue', $v)) return (float) $v['doubleValue'];
    if (array_key_exists('booleanValue', $v)) return (bool) $v['booleanValue'];
    if (array_key_exists('mapValue', $v)) {
        $o = [];
        foreach (($v['mapValue']['fields'] ?? []) as $k => $x) $o[$k] = meta_val($x);
        return $o;
    }
    if (array_key_exists('arrayValue', $v)) return array_map('meta_val', $v['arrayValue']['values'] ?? []);
    return null;
}

function meta_doc(string $path): ?array
{
    $j = meta_get('https://firestore.googleapis.com/v1/projects/' . META_PROJECT . '/databases/(default)/documents/' . $path);
    if (!$j) return null;
    $o = [];
    foreach (($j['fields'] ?? []) as $k => $v) $o[$k] = meta_val($v);
    return $o;
}

function meta_abs(string $src): string
{
    if ($src === '') return '';
    if (preg_match('#^https?://#i', $src)) return $src;
    return META_STORE_URL . '/' . ltrim($src, '/');
}

function meta_cell($v): string
{
    $s = trim(preg_replace('/\s+/', ' ', (string) $v));
    return preg_match('/[",\n]/', $s) ? '"' . str_replace('"', '""', $s) . '"' : $s;
}

if (is_file(META_CACHE) && filemtime(META_CACHE) > time() - META_CACHE_TTL && !isset($_GET['refresh'])) {
    header('Content-Type: text/csv; charset=utf-8');
    readfile(META_CACHE);
    exit;
}

// Catálogo publicado de la tienda (MySQL, servido por el servidor Node en /api/catalogo)
$cat = meta_get(META_STORE_URL . '/api/catalogo');
if (!$cat || !is_array($cat['products'] ?? null)) meta_fail('Catálogo no disponible por ahora.');

$rows = [implode(',', ['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link', 'image_link', 'additional_image_link', 'brand', 'google_product_category', 'gender', 'item_group_id'])];
{
    foreach ($cat['products'] as $p) {
        $price = (int) ($p['priceCop'] ?? 0);
        if ($price <= 0 || empty($p['id'])) continue;
        $regular = (int) ($p['originalPriceCop'] ?? 0);
        if ($price === META_PROMO_PRICE) $regular = META_REGULAR_PRICE;
        $onSale = $regular > $price;
        $inStock = false;
        foreach (($p['sizes'] ?? []) as $s) if (!empty($s['inStock'])) { $inStock = true; break; }
        $images = [];
        foreach ((array) ($p['images'] ?? []) as $img) if (is_string($img) && $img !== '') $images[] = meta_abs($img);
        if (!$images && !empty($p['image'])) $images[] = meta_abs((string) $p['image']);
        $name = (string) ($p['name'] ?? 'Producto');
        $desc = trim((string) ($p['description'] ?? ''));
        if ($desc === '') $desc = $name . ' disponible en tallas EUR 36 a 44. Envío gratis a toda Colombia y pago en cuotas con Addi.';
        $gender = ['Hombre' => 'male', 'Mujer' => 'female'][$p['gender'] ?? ''] ?? 'unisex';
        $rows[] = implode(',', array_map('meta_cell', [
            $p['sku'] ?? $p['id'],
            mb_substr($name, 0, 150),
            mb_substr($desc, 0, 5000),
            $inStock ? 'in stock' : 'out of stock',
            'new',
            ($onSale ? $regular : $price) . ' COP',
            $onSale ? $price . ' COP' : '',
            META_STORE_URL . '/?producto=' . rawurlencode((string) $p['id']),
            $images[0] ?? '',
            implode(',', array_slice($images, 1, 9)),
            ($p['brand'] ?? '') !== '' ? $p['brand'] : 'WORLDTENNISCALI',
            'Apparel & Accessories > Shoes',
            $gender,
            $p['sku'] ?? $p['id'],
        ]));
    }
}
$csv = implode("\n", $rows) . "\n";
@file_put_contents(META_CACHE, $csv, LOCK_EX);
header('Content-Type: text/csv; charset=utf-8');
echo $csv;
