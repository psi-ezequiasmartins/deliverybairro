## deliverybairro.com (UserApp v1.0)
Aplicação Mobile (Android/iOs) escrita em React Native + Expo SDK 52 parte integrante do projeto psi-Delivery v1.0 (Sistema de Gestão de Pedidos e Entregas a Domicílio para Bares, Restaurantes, Fastfoods, Deliveries em geral).

## Atualizando o Node.Js/NPM, Expo-CLI e EAS-CLI

> https://www.npmjs.com/package/npm-windows-upgrade<br />
> npm install -g expo-cli<br />
> npm install -g eas-cli

## Instalação
> npm | yarn install

## Building Apk
> <strong>eas build -p android --profile preview</strong>

## Monitoramento de erros (Sentry)

Antes do build, crie um projeto React Native no Sentry e configure estas variáveis no ambiente EAS `preview`:

- `EXPO_PUBLIC_SENTRY_DSN`: DSN do projeto Sentry.
- `SENTRY_ORG` e `SENTRY_PROJECT`: slugs da organização e do projeto no Sentry.
- `SENTRY_AUTH_TOKEN`: token de organização com permissão para enviar source maps; marque-o como sensível.

O DSN é incluído no app; o token de autenticação é usado somente durante o build para enviar source maps e não deve ser commitado. Os perfis EAS definem `SENTRY_ENVIRONMENT` e `EXPO_PUBLIC_SENTRY_ENVIRONMENT` (`preview`, `production` ou `development`) para manter o ambiente consistente entre erros nativos e JavaScript. Com as quatro variáveis Sentry configuradas, o plugin também inicializa o SDK nativamente antes do JavaScript, ajudando a capturar falhas que abortam durante a inicialização do APK.

Configure as variáveis em **Expo Dashboard → Project → Environment variables**, selecionando `preview`, e gere o APK:

```sh
eas build -p android --profile preview
```

O Sentry captura erros JavaScript e nativos; o `ErrorBoundary` do app também reporta exceções capturadas. A inicialização nativa amplia a captura para falhas ocorridas antes do JavaScript carregar. Os source maps enviados pelo plugin permitem ler stack traces desminificados.

## Execução
> npx expo start

<img src='.temp/logo.png' width=300 />

## Acesse esse projeto em <a href="https://deliverybairro.com" target="_blank">deliverybairro.com</a>

## Última Revisão/Atualização:
21-09-2025 07:56:39

Desenvolvido por <a href="https://github.com/psi-ezequiasmartins" target="_blank">Ezequias Martins</a> ® 1999-2025 Direitos Reservados
<p><a href="https://linezequiasmartins.blogspot.com/" target="_blank"><img src=".temp/assinatura.jpg"></a></p>

## Contato
<p>Email: ezequiasmartins@gmail.com<br />Telefone: (31) 98410-7540 WhatsApp<br />Telegram: t.me/psi_software</p>

## Build Expo EAS-CLI 03-12-2026 22:47 Git ref: 32eb263

  ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄
  █ ▄▄▄▄▄ █▄▀▀▄▄ ▄█▀  ▀█▀ █▄  █▀█ ▄▄▄▄▄ █
  █ █   █ ███▄█  █ ▄▀ ▄ ▄█▄▄ ▄  █ █   █ █
  █ █▄▄▄█ ██▄▀▄▀█ ██▄█▄█▄▄▀▀▀██▄█ █▄▄▄█ █
  █▄▄▄▄▄▄▄█ █ ▀▄▀▄█ █ ▀ █ █▄▀▄█ █▄▄▄▄▄▄▄█
  █▄▄▀▄▄▀▄▀▀ ▄▄ ██▀ ▄▄▀ ██▀█▀  ██▄▀▀██▀▄█
  ██▄█▄▀▀▄█ ▀▀▄ ▄█ █ ▀▀▀██▄▀█▀▄ ▄▄▄▄▄ ▄▄█
  ██  ▄▀█▄ ▄█▀ ▄█   █▄█ ██ ▄▀▀ ▀█▄▄▀ ▀ ▄█
  █▄  ▀█▄▄ ▀█▀██▄▄ ▄█▄  ▄███▄█▄█▀▄▀▄█▀▄ █
  █ ▀▄▀▄ ▄▀▄▄ ▄▄▄  █▀▄▀▀█▄▄▄▄▀ █▀▄██ ▄▄▄█
  █   ▄▀█▄ █▀  ▀▀  ▀█▄ ▄█▄  ▀  ▄▀█▄▀▀██ █
  █▀ ██  ▄  ▀█▀▀██ ▀▄▀ █▄▀ ▄█▄▀█ ▄▀  ▀ ▄█
  ██ ▄▄█▀▄ █▄█ ▄█ ▄█ ██ ▄█▄███▄▄█  ▄▀▀▀ █
  █▀▄▀  ▄▄▀▄█▀ ▀▀▀ █▀ █▄█▀▀▄█▀  █▄▄▀█▀▀▄█
  █ ▄██▄█▄███▄█▄██▄███▄ ▄ ▀ ▄█ █▄█ ▀  ▄ █
  █▄██▄█▄▄█ ██▄▄▄ ▀▀▀▄  █▄▄█ ██ ▄▄▄ █  ██
  █ ▄▄▄▄▄ ██▄▀ ▄ ▀ ▀█▀ █▄▄▄ ▀▀█ █▄█  ▄█▄█
  █ █   █ █  █▀▄█  ▀▄▄ ▄▀ ▀██▄ ▄  ▄▄ █▄▄█
  █ █▄▄▄█ █▀  ▄ ▄   ▀▀▀▄█▄▄█▄  ██▀▄ █ ▀ █
  █▄▄▄▄▄▄▄█▄▄▄▄██▄▄▄██▄▄███▄█▄█▄▄▄██▄██▄█


🤖 Open this link on your Android devices (or scan the QR code) to install the app:
https://expo.dev/accounts/ezequiasmartins/projects/UserApp/builds/8eb6413e-66c7-47ff-9de6-21c4c2fd43eb

√ Install and run the Android build on an emulator? ... no

D:\psi_software\psi-delivery\UserApp>