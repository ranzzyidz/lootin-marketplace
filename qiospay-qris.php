<?php
/**
 * Plugin Name: QiosPay QRIS
 * Description: Terima pembayaran QRIS (semua e-wallet & m-banking) dengan konfirmasi otomatis via QiosPay.
 * Version: 1.0.0
 * Author: QiosPay
 * Requires PHP: 7.4
 * WC requires at least: 6.0
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('before_woocommerce_init', function () {
    if (class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class)) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true);
    }
});

add_action('plugins_loaded', function () {
    if (!class_exists('WC_Payment_Gateway')) {
        return;
    }
    require_once __DIR__ . '/QiosPay.php';

    class WC_Gateway_QiosPay extends WC_Payment_Gateway
    {
        public function __construct()
        {
            $this->id = 'qiospay';
            $this->method_title = 'QiosPay QRIS';
            $this->method_description = 'QRIS dinamis dengan konfirmasi otomatis. Webhook: ' . home_url('/?wc-api=qiospay');
            $this->has_fields = false;
            $this->supports = ['products'];
            $this->init_form_fields();
            $this->init_settings();
            $this->title = $this->get_option('title');
            $this->description = $this->get_option('description');
            add_action('woocommerce_update_options_payment_gateways_' . $this->id, [$this, 'process_admin_options']);
            add_action('woocommerce_api_qiospay', [$this, 'handle_webhook']);
        }

        public function init_form_fields()
        {
            $this->form_fields = [
                'enabled' => ['title' => 'Aktif', 'type' => 'checkbox', 'label' => 'Aktifkan QRIS QiosPay', 'default' => 'no'],
                'title' => ['title' => 'Judul', 'type' => 'text', 'default' => 'QRIS (GoPay, OVO, DANA, ShopeePay, m-banking)'],
                'description' => ['title' => 'Deskripsi', 'type' => 'textarea', 'default' => 'Scan QRIS dengan aplikasi pembayaran apa pun. Pesanan diproses otomatis setelah bayar.'],
                'api_key' => ['title' => 'API Key', 'type' => 'password', 'description' => 'qp_live_… dari my.qiospay.com → Toko & API Key'],
                'webhook_secret' => ['title' => 'Private Key (Webhook Secret)', 'type' => 'password', 'description' => 'whsec_… (Private Key toko) dari my.qiospay.com → Toko & API Key. Isi Callback URL toko dengan: ' . home_url('/?wc-api=qiospay')],
                'base_url' => ['title' => 'Server QiosPay', 'type' => 'text', 'default' => 'https://my.qiospay.com'],
                'expiry' => ['title' => 'Masa berlaku QR (menit)', 'type' => 'number', 'default' => '30'],
            ];
        }

        private function client()
        {
            return new QiosPay\Client($this->get_option('api_key'), $this->get_option('base_url') ?: 'https://my.qiospay.com');
        }

        public function process_payment($order_id)
        {
            $order = wc_get_order($order_id);
            if ($order->get_currency() !== 'IDR') {
                wc_add_notice('QRIS hanya untuk mata uang IDR.', 'error');
                return ['result' => 'failure'];
            }
            $amount = (int) round($order->get_total());
            try {
                $inv = $this->client()->createInvoice([
                    'amount' => $amount,
                    'ref_id' => 'WC-' . $order->get_id() . '-' . $amount,
                    'description' => 'Pesanan #' . $order->get_order_number() . ' — ' . get_bloginfo('name'),
                    'expires_in' => max(5, (int) $this->get_option('expiry')) * 60,
                    'success_url' => $this->get_return_url($order),
                    'callback_url' => home_url('/?wc-api=qiospay'),
                    'customer' => ['name' => $order->get_formatted_billing_full_name(), 'email' => $order->get_billing_email(), 'phone' => $order->get_billing_phone()],
                    'metadata' => ['wc_order_id' => $order->get_id()],
                ]);
            } catch (QiosPay\Exception $e) {
                wc_add_notice('QRIS sementara tidak tersedia: ' . $e->getMessage(), 'error');
                return ['result' => 'failure'];
            }
            $order->update_meta_data('_qiospay_invoice_id', $inv['id']);
            $order->update_meta_data('_qiospay_total', $inv['total_amount']);
            $order->update_status('pending', 'Menunggu pembayaran QRIS Rp' . number_format($inv['total_amount'], 0, ',', '.'));
            $order->save();
            WC()->cart->empty_cart();
            return ['result' => 'success', 'redirect' => $inv['pay_url']];
        }

        public function handle_webhook()
        {
            $raw = file_get_contents('php://input');
            try {
                $event = QiosPay\Client::verifyWebhook($raw, $_SERVER['HTTP_X_QIOSPAY_SIGNATURE'] ?? '', $this->get_option('webhook_secret'));
            } catch (QiosPay\Exception $e) {
                status_header($e->httpStatus ?: 400);
                exit('invalid signature');
            }
            $data = $event['data'] ?? [];
            $orderId = (int) ($data['metadata']['wc_order_id'] ?? 0);
            $order = $orderId ? wc_get_order($orderId) : false;
            if (!$order || $order->get_meta('_qiospay_invoice_id') !== ($data['id'] ?? '')) {
                status_header(200);
                exit('order not found');
            }
            if (($event['event'] ?? '') === 'invoice.paid' && !$order->is_paid()) {
                $order->payment_complete($data['id']);
                $order->add_order_note('Lunas via QRIS (QiosPay) — pembayar ' . ($data['paid_by'] ?? '-') . ', total Rp' . number_format($data['total_amount'], 0, ',', '.'));
            } elseif (in_array($event['event'] ?? '', ['invoice.expired', 'invoice.cancelled'], true) && $order->has_status('pending')) {
                $order->update_status('cancelled', 'QRIS ' . ($event['event'] === 'invoice.expired' ? 'kedaluwarsa' : 'dibatalkan') . '.');
            }
            status_header(200);
            exit('ok');
        }
    }

    add_filter('woocommerce_payment_gateways', function ($gateways) {
        $gateways[] = 'WC_Gateway_QiosPay';
        return $gateways;
    });
});
