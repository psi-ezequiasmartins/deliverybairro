# CourierApp

Aplicativo Expo para entregadores do DeliveryBairro. A interface e os assets partem do padrão visual do UserApp; a autenticação e os endpoints do Courier são próprios.

## Identidade e perfil

- `usuarios.USER_ID` é a identidade única e guarda a senha compartilhada com o UserApp.
- `couriers.COURIER_ID` identifica o perfil operacional do entregador; `couriers.USER_ID` referencia a pessoa em `usuarios`.
- `pedidos.PEDIDO_ID` identifica o pedido e relaciona `DELIVERY_ID`, `USER_ID` e `COURIER_ID`.
- O CourierApp não cria outro usuário nem grava uma senha na tabela `couriers`. A inscrição valida a conta existente e o Delivery ativa o perfil pela tela administrativa de entregadores.
- A autenticação usa `/api/courier/authenticate`, separada da autenticação do UserApp, mas consulta a mesma senha em `usuarios`.

## Banco de dados e backend

1. Faça backup do banco.
2. No banco existente `deliverybairro`, execute [`../database/schema-courierapp.sql`](../database/schema-courierapp.sql). O script cria o perfil, histórico de localização e relacionamentos/campos de pedidos necessários.
3. Implante/reinicie o backend com `src/routes_courierapp.js` e `src/routes_admin.js` atualizados. As alterações locais não alteram o servidor remoto até o deploy.
4. O Admin do DeliveryApp ativa ou desativa perfis em `/admin/couriers`.

O arquivo `database/schema-courierapp.sql` substitui as migrations Courier antigas de `backend/migrations/20261210_*`; não execute essas migrations antigas após este schema.

## Configuração local

Crie `.env` com base em `.env.example`:

```env
BASE_URL=https://srv.deliverybairro.com
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=
```

Configure uma chave Google Maps com Maps SDK for Android/iOS e Directions API habilitados e restrinja-a aos identificadores deste aplicativo. Sem a chave Directions, o app informa que está mostrando um traçado aproximado; o botão de navegação abre o Google Maps.

Instalação e execução:

```powershell
corepack yarn install
corepack yarn start
```

O GPS é compartilhado enquanto a tela da entrega está aberta e o app tem permissão de localização em primeiro plano. O UserApp consulta o último ponto em `/api/orders/:orderId/tracking` e recebe atualizações pelo evento `orderStatusUpdated`.
