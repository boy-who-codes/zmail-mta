<?php
  $config['db_dsnw'] = 'sqlite:////var/roundcube/db/sqlite.db?mode=0646';
  $config['db_dsnr'] = '';
  $config['imap_host'] = 'dovecot:143';
  $config['smtp_host'] = 'kumomta:2525';
  $config['username_domain'] = '';
  $config['temp_dir'] = '/tmp/roundcube-temp';
  $config['skin'] = 'elastic';
  $config['request_path'] = '/roundcube/';
  $config['product_name'] = 'HawkMTA Webmail';
  $config['plugins'] = array_filter(array_unique(array_merge($config['plugins'] ?? [], ['archive', 'zipdownload'])));
