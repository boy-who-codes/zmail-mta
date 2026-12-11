<?php
// HawkMTA Webmail Custom Configuration Override
$config['product_name'] = 'HawkMTA Webmail';
$config['skin_logo'] = 'skins/elastic/images/logo.svg';

// KumoMTA only advertises AUTH PLAIN after STARTTLS, so use tls://kumomta:2525
$config['smtp_host'] = 'tls://kumomta:2525';
$config['smtp_auth_type'] = 'PLAIN';

// Allow internal Docker TLS hostnames (dovecot:143 / kumomta:2525) without CN mismatch errors
$config['imap_conn_options'] = [
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
        'allow_self_signed' => true,
    ],
];
$config['smtp_conn_options'] = [
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
        'allow_self_signed' => true,
    ],
];
$config['imap_auth_type'] = 'LOGIN';
