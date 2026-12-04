#!/bin/sh
# PROJ-31 Phase 1: Frischen Contabo-Server (Ubuntu 24.04) einrichten und absichern.
# Einmalig als root ausführen. Das Skript kann gefahrlos erneut laufen.
#
#   ADMIN_USER=hermann sh bootstrap.sh
#
# Vorher: Dein SSH-Schlüssel muss in /root/.ssh/authorized_keys stehen (bei der
# Contabo-Bestellung hinterlegt). Er wird für ADMIN_USER übernommen.
# Danach: In einem ZWEITEN Terminal  ssh <ADMIN_USER>@<server>  testen, bevor du
# die root-Sitzung schließt. Root- und Passwort-Login sind dann abgeschaltet.
set -eu

ADMIN_USER=${ADMIN_USER:?ADMIN_USER setzen, z. B. ADMIN_USER=hermann sh bootstrap.sh}
SWAP_SIZE=${SWAP_SIZE:-2G}

# Ubuntu (adduser) erlaubt nur Kleinbuchstaben, Ziffern, - und _.
printf '%s' "$ADMIN_USER" | grep -Eq '^[a-z][a-z0-9_-]{0,31}$' || {
  echo "ADMIN_USER '$ADMIN_USER' ist ungültig: nur Kleinbuchstaben, Ziffern, - und _ (z. B. hermann)." >&2
  exit 1
}

[ "$(id -u)" -eq 0 ] || { echo "Bitte als root ausführen." >&2; exit 1; }
[ -s /root/.ssh/authorized_keys ] || { echo "/root/.ssh/authorized_keys ist leer – ohne Schlüssel sperrst du dich aus." >&2; exit 1; }

export DEBIAN_FRONTEND=noninteractive

echo "==> Pakete"
apt-get update -q
apt-get -yq upgrade
apt-get -yq install ca-certificates curl git jq openssl ufw fail2ban unattended-upgrades restic rclone

echo "==> Zeitzone"
timedatectl set-timezone Europe/Berlin

echo "==> Swap ($SWAP_SIZE)"
if ! swapon --show | grep -q .; then
  fallocate -l "$SWAP_SIZE" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-whizzky-swap.conf
  sysctl -q -p /etc/sysctl.d/99-whizzky-swap.conf
fi

echo "==> Docker"
mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ]; then
  cat > /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
EOF
fi
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
docker network inspect edge >/dev/null 2>&1 || docker network create edge

echo "==> Nutzer"
if ! id "$ADMIN_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$ADMIN_USER"
fi
usermod -aG sudo,docker "$ADMIN_USER"
install -d -m 700 -o "$ADMIN_USER" -g "$ADMIN_USER" "/home/$ADMIN_USER/.ssh"
install -m 600 -o "$ADMIN_USER" -g "$ADMIN_USER" /root/.ssh/authorized_keys "/home/$ADMIN_USER/.ssh/authorized_keys"
# sudo ohne Passwort, weil der Nutzer kein Passwort hat (Login nur per Schlüssel).
echo "$ADMIN_USER ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/90-$ADMIN_USER"
chmod 440 "/etc/sudoers.d/90-$ADMIN_USER"

# Nutzer für GitHub Actions: darf nur deploy.sh ausführen (erzwungener Befehl in
# authorized_keys, siehe Runbook). Docker-Gruppe ist nötig zum Neustarten.
if ! id deploy >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" deploy
fi
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

echo "==> Verzeichnisse"
install -d -m 755 -o "$ADMIN_USER" -g "$ADMIN_USER" /opt/whizzky /opt/whizzky/deploy
# Gruppe deploy darf lesen (app.env), schreiben nur der Admin.
install -d -m 750 -o "$ADMIN_USER" -g deploy /opt/whizzky/prod /opt/whizzky/staging
install -d -m 700 -o root -g root /opt/whizzky/backup
# deploy.sh schreibt dort sein Protokoll.
touch /opt/whizzky/prod/deploy-history.log /opt/whizzky/staging/deploy-history.log
chown deploy:deploy /opt/whizzky/prod/deploy-history.log /opt/whizzky/staging/deploy-history.log

echo "==> Firewall"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> fail2ban"
cat > /etc/fail2ban/jail.d/whizzky.local <<'EOF'
[sshd]
enabled = true
maxretry = 5
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "==> Automatische Sicherheitsupdates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

echo "==> SSH absichern"
# Dateiname mit 00-, weil sshd den ERSTEN gefundenen Wert nimmt und Contabo/
# cloud-init eigene Dateien (z. B. 50-cloud-init.conf) mitbringt.
cat > /etc/ssh/sshd_config.d/00-whizzky.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
X11Forwarding no
EOF
sshd -t
systemctl reload ssh

echo
echo "Fertig. JETZT in einem zweiten Terminal testen:  ssh $ADMIN_USER@<server-ip>"
echo "Erst wenn das klappt, diese root-Sitzung schließen."
