# My Novels browser extension

Adds the chapter you are reading to your own My Novels site. It sends the page as your browser shows it, so sites
that refuse the site's own link fetching (such as hetushu or 69shuba) still work: your browser is the one that was
let in. The page goes only to the address you give it, never anywhere else.

## Set up (once)

1. Make a long random secret, at least 24 characters. For example, in PowerShell:
   `[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])`
2. Put it in `apps/web/.env.local` as `EXTENSION_TOKEN=...` and restart the web app.
3. In Chrome or Edge open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, press **Load
   unpacked** and pick this `extension` folder.
4. Pin the extension, open its popup, and under **Connection** paste your site's address
   (`http://127.0.0.1:3000` on your own computer) and the same secret.

## Use

Open a chapter page, press the extension's button, choose the novel and press **Add this chapter**. The popup then
offers **Go to the next chapter**, which opens the next page so you can add it the same way.
