<?php
// HawkMTA Webmail Custom Configuration Override
$config['product_name'] = 'HawkMTA Webmail';
$config['skin_logo'] = 'skins/elastic/images/logo.svg';

// Roundcube runs inside the trusted Docker network (already in KumoMTA relay_hosts)
// and users are already authenticated via Dovecot IMAP on login.
$config['smtp_host'] = 'kumomta:2525';
$config['smtp_user'] = '';
$config['smtp_pass'] = '';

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
