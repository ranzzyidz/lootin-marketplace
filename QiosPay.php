<?php
/**
 * QiosPay PHP SDK — tanpa dependensi (cURL). PHP 7.4+.
 *
 *   $qp = new QiosPay\Client('qp_live_xxx', 'https://my.qiospay.com');
 *   $inv = $qp->createInvoice(['amount' => 150000, 'ref_id' => 'ORDER-1001', 'callback_url' => 'https://toko/webhook']);
 *   header('Location: ' . $inv['pay_url']);
 *
 *   // Webhook:
 *   $event = QiosPay\Client::verifyWebhook(file_get_contents('php://input'), $_SERVER['HTTP_X_QIOSPAY_SIGNATURE'] ?? '', 'whsec_xxx');
 */

namespace QiosPay;

class Exception extends \Exception
{
    public $errorCode;
    public $httpStatus;

    public function __construct($message, $errorCode = 'ERROR', $httpStatus = 0)
    {
        parent::__construct($message);
        $this->errorCode = $errorCode;
        $this->httpStatus = $httpStatus;
    }
}

class Client
{
    const VERSION = '1.0.0';

    private $apiKey;
    private $baseUrl;
    private $timeout;

    public function __construct($apiKey, $baseUrl = 'https://my.qiospay.com', $timeout = 20)
    {
        $this->apiKey = trim($apiKey);
        $this->baseUrl = rtrim($baseUrl, '/');
        $this->timeout = $timeout;
    }

    /** @return array tagihan: id, status, amount, unique_code, total_amount, qris_content, qr_image_url, pay_url, expires_at … */
    public function createInvoice(array $params)
    {
        return $this->request('POST', '/v1/invoices', $params);
    }

    /** @param string $idOrRef UUID tagihan atau ref_id Anda */
    public function getInvoice($idOrRef)
    {
        return $this->request('GET', '/v1/invoices/' . rawurlencode($idOrRef));
    }

    public function cancelInvoice($id)
    {
        return $this->request('POST', '/v1/invoices/' . rawurlencode($id) . '/cancel');
    }

    /** Hanya untuk API key mode test (sandbox). */
    public function simulatePayment($id)
    {
        return $this->request('POST', '/v1/invoices/' . rawurlencode($id) . '/simulate');
    }

    public function listInvoices(array $query = [])
    {
        return $this->request('GET', '/v1/invoices' . ($query ? '?' . http_build_query($query) : ''));
    }

    public function me()
    {
        return $this->request('GET', '/v1/me');
    }

    private function request($method, $path, $body = null)
    {
        $ch = curl_init($this->baseUrl . $path);
        $headers = [
            'Authorization: Bearer ' . $this->apiKey,
            'Accept: application/json',
            'User-Agent: qiospay-php/' . self::VERSION,
        ];
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $this->timeout,
            CURLOPT_CONNECTTIMEOUT => 10,
        ]);
        if ($body !== null) {
            $headers[] = 'Content-Type: application/json';
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
        }
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        if (PHP_VERSION_ID < 80000) {
            curl_close($ch);
        }
        if ($raw === false) {
            throw new Exception('Tidak bisa terhubung ke QiosPay: ' . $err, 'NETWORK', 0);
        }
        $json = json_decode($raw, true);
        if ($status < 200 || $status >= 300) {
            $e = isset($json['error']) ? $json['error'] : [];
            throw new Exception(isset($e['message']) ? $e['message'] : 'HTTP ' . $status, isset($e['code']) ? $e['code'] : 'HTTP_' . $status, $status);
        }
        return isset($json['data']) ? $json['data'] : $json;
    }

    /**
     * Verifikasi tanda tangan webhook lalu kembalikan event (array). Lempar Exception bila tidak sah.
     * @param int $tolerance detik toleransi umur timestamp (anti replay)
     */
    public static function verifyWebhook($rawBody, $signatureHeader, $secret, $tolerance = 600)
    {
        $parts = [];
        foreach (explode(',', (string) $signatureHeader) as $p) {
            $kv = explode('=', trim($p), 2);
            if (count($kv) === 2) {
                $parts[$kv[0]] = $kv[1];
            }
        }
        if (empty($parts['t']) || empty($parts['v1'])) {
            throw new Exception('Header X-QiosPay-Signature tidak ada / rusak', 'BAD_SIGNATURE', 400);
        }
        if ($tolerance > 0 && abs(time() - (int) $parts['t']) > $tolerance) {
            throw new Exception('Timestamp webhook kedaluwarsa', 'BAD_SIGNATURE', 400);
        }
        $expected = hash_hmac('sha256', $parts['t'] . '.' . $rawBody, $secret);
        if (!hash_equals($expected, $parts['v1'])) {
            throw new Exception('Tanda tangan webhook tidak cocok', 'BAD_SIGNATURE', 401);
        }
        $event = json_decode($rawBody, true);
        if (!is_array($event)) {
            throw new Exception('Body webhook bukan JSON', 'BAD_BODY', 400);
        }
        // Event sandbox hanya sah bila diverifikasi dengan Sandbox Secret (whsec_test_…), tak pernah dengan kunci live.
        $isTest = ($event['mode'] ?? '') === 'test' || ($event['data']['mode'] ?? '') === 'test';
        if ($isTest && strpos((string) $secret, 'whsec_test_') !== 0) {
            throw new Exception('Event sandbox ditolak di integrasi live', 'SANDBOX_EVENT', 400);
        }
        return $event;
    }
}
