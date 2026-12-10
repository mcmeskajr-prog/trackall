# TrackAll Sync (extensão do Playnite)

Envia ao TrackAll os jogos e visual novels que abres e fechas no Playnite (nome, capa, géneros, ano, tempo total). O TrackAll decide o resto (ver `worker/AUTOTRACK.md`).

## Instalar
1. Fecha o Playnite.
2. Copia a pasta `TrackAllSync` (esta) para `%AppData%\Playnite\Extensions\` (versão instalada) ou para a pasta `Extensions` dentro do Playnite (versão portátil).
3. Dentro dela, copia `config.example.json` para `config.json` e põe o teu `AUTOTRACK_TOKEN` (o mesmo do Cloudflare). **O `config.json` fica só no teu PC.**
4. Abre o Playnite. Em **Extensões** deve aparecer «TrackAll: enviar jogos selecionados».

## Usar
- Abre ou fecha um jogo pelo Playnite → o evento é enviado sozinho.
- Para jogos que já tinhas: seleciona-os na biblioteca → menu **Extensões** → *TrackAll: enviar jogos selecionados* (envia em lotes de 10).
- O resultado de cada envio fica em `log.txt` (mesma pasta). Enquanto o Worker não tiver `AUTOTRACK_APPLY=1`, só mostra a pré-visualização (`applied=False`) e não escreve nada.

## Notas
- O nome do jogo deve estar certo (ex.: «Black Souls II», não o nome do executável). Descarrega os metadados antes.
- A capa só é enviada uma vez por jogo (`sent-covers.json`).
- Requer PowerShell 5.1 (o do Windows); o Playnite não suporta PowerShell 7.
