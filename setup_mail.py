#!/usr/bin/env python3
"""Configure the support mailbox outside the public webroot and repository."""
import argparse
import getpass
import grp
import json
import os
import tempfile
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description='Configure SMTP for hello@seodiscovertool.com')
    parser.add_argument('--provider', choices=('titan', 'm365'), default='titan',
                        help='GoDaddy Professional Email (default) or Microsoft 365 with SMTP AUTH enabled')
    args = parser.parse_args()
    if os.geteuid() != 0:
        parser.error('Run as root: sudo python3 setup_mail.py')
    if not os.isatty(0):
        parser.error('Run interactively in a terminal so the password can be entered without echo.')
    password = getpass.getpass('Mailbox password (hidden): ')
    if not password or len(password.encode('utf-8')) > 1024:
        parser.error('Invalid password; configuration unchanged.')
    directory = Path('/etc/seodiscovertool')
    if directory.is_symlink():
        parser.error('Configuration directory must not be a symbolic link.')
    directory.mkdir(mode=0o750, parents=True, exist_ok=True)
    gid = grp.getgrnam('www-data').gr_gid
    os.chown(directory, 0, gid)
    os.chmod(directory, 0o750)
    target = directory / 'smtp.json'
    fd, temporary = tempfile.mkstemp(dir=directory, prefix='.smtp-')
    try:
        os.fchown(fd, 0, gid)
        os.fchmod(fd, 0o640)
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            fd = None
            json.dump({'provider': args.provider, 'password': password}, f)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temporary, target)
    finally:
        if fd is not None:
            os.close(fd)
        if os.path.exists(temporary):
            os.unlink(temporary)
    print('SMTP configuration saved privately. Run the mail test to verify delivery.')

if __name__ == '__main__':
    main()
