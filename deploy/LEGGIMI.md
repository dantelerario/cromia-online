# Spostare il server su un VPS

Serve a tenere Cromia Online acceso anche a PC spento, con un indirizzo che non cambia. Le istruzioni sono per Debian o Ubuntu.

**Che cosa serve prima di cominciare**

- Un VPS con almeno 1 GB di memoria. Con un mondo nuovo e nessun collegato il server ne usa circa 220 MB.
- Un dominio, o un sottodominio come `gioco.example.it`, con un record A che punta all'indirizzo del VPS. Senza dominio non c'è il certificato, e dalla pagina di GitHub non ci si può collegare.
- Le porte 80 e 443 aperte. La 8787 resta chiusa: al gioco si arriva solo passando da Caddy.

## 1. Programmi

Node.js, da NodeSource:

```
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git
```

[Caddy](https://caddyserver.com/docs/install), che pensa al certificato:

```
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

## 2. Il gioco

Un utente apposta, senza accesso, e una cartella con il gioco e, a parte, i dati:

```
sudo useradd --system --home /opt/cromia --shell /usr/sbin/nologin cromia
sudo mkdir -p /opt/cromia/data
sudo git clone https://github.com/dantelerario/cromia-online /opt/cromia/gioco
cd /opt/cromia/gioco
sudo npm install --omit=dev --no-fund --no-audit
sudo cp server/config.example.json /opt/cromia/config.json
sudo chown -R cromia:cromia /opt/cromia
```

In `/opt/cromia/config.json` cambia `"host"` in `"127.0.0.1"`, così il gioco risponde solo a Caddy.

## 3. Portarsi dietro il mondo

Sul PC, a server spento (comando `esci`, che salva), copia la cartella `data`:

```
scp -r data UTENTE@INDIRIZZO:/tmp/cromia-data
```

Sul VPS:

```
sudo cp -r /tmp/cromia-data/. /opt/cromia/data/
sudo chown -R cromia:cromia /opt/cromia/data
rm -rf /tmp/cromia-data
```

Se parti da un mondo vuoto salta questo passo e, appena acceso il server, **registra subito il tuo account**: il primo diventa amministratore.

## 4. Accendere

```
sudo cp deploy/cromia.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cromia
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Nel `Caddyfile` metti il tuo dominio al posto di `gioco.example.it`. Poi apri `https://IL-TUO-DOMINIO`: client e server sono lì insieme. Dalla pagina di GitHub ci si collega con `wss://IL-TUO-DOMINIO/ws`.

## Tenerlo in ordine

| Che cosa | Come |
|---|---|
| Vedere che cosa succede | `sudo journalctl -u cromia -f` |
| Fermare, riavviare | `sudo systemctl stop cromia`, `sudo systemctl restart cromia`: prima di chiudersi salva |
| Aggiornare | `cd /opt/cromia/gioco`, `sudo -u cromia git pull`, `sudo -u cromia npm install --omit=dev`, `sudo systemctl restart cromia` |
| Dopo l'aggiornamento alla 2.3.1 | se hai già un `Caddyfile`, aggiungi le righe nuove di `deploy/Caddyfile` (`header Strict-Transport-Security` e `header_up -CF-Connecting-IP`), poi `sudo systemctl reload caddy` |
| Comandi di gestione | dal gioco, con un account amministratore: `[aiuto` |
| Password persa dall'amministratore | `sudo systemctl stop cromia`, `sudo -u cromia env CROMIA_DATA=/opt/cromia/data npm run password -- nome`, `sudo systemctl start cromia` |

**Copie.** In `/opt/cromia/data` ci sono le ultime 5 copie del mondo e, in `giorni/`, una al giorno per 7 giorni. Stanno tutte sullo stesso disco: ogni tanto scaricane una sul PC. Per tornare a un giorno preciso, a server fermo:

```
gunzip -c /opt/cromia/data/giorni/mondo-AAAA-MM-GG.json.gz | sudo -u cromia tee /opt/cromia/data/mondo.json > /dev/null
```

**Orari.** Assedi, tornei e stagioni seguono `world.zone` (`Europe/Rome`), non l'orologio del VPS.
