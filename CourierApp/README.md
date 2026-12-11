# CourierApp - DeliveryBairro

Aplicativo React Native + Expo para entregadores do DelireryBairro. Permite que entregadores gerenciem pedidos, naveguem até os destinos e façam entregas de forma eficiente.

## 🚀 Características

### Autenticação
- Login/logout de entregadores
- Cadastro de novos entregadores
- Recuperação de senha
- Autenticação via backend e MySQL

### Dashboard
- Status do entregador (Online/Offline/Ocupado)
- Estatísticas de entregas
- Resumo de pedidos do dia
- Ações rápidas

### Gerenciamento de Pedidos
- Lista de pedidos disponíveis
- Aceitar/rejeitar pedidos
- Lista de pedidos aceitos
- Detalhes completos do pedido
- Controle do fluxo de entrega (coleta → entrega → finalização)

### Navegação
- Integração com Google Maps
- Rastreamento em tempo real
- Cálculo de rotas otimizadas
- Atualização de localização durante entrega
- Suporte a apps externos de navegação

### Outros Recursos
- Sistema de internacionalização (PT/EN/ES)
- Atualizações em tempo real via Socket.IO enquanto o app estiver conectado
- Logs detalhados para debug
- Interface responsiva e otimizada

## 📱 Tecnologias

- **React Native** 0.88.2
- **Expo SDK** ~58.1.1
- **React Navigation** 7.x
- **React Native Maps** 1.29.11
- **React Native Maps Directions** 1.9.0
- **Axios** para API calls
- **i18next** para internacionalização

## 🛠️ Configuração

### Pré-requisitos

- Node.js 18+
- Expo CLI
- Android Studio ou Xcode
- Backend do DeliveryBairro configurado
- Google Maps API key

### Instalação

1. Clone o repositório:
```bash
cd CourierApp
```

2. Instale as dependências:
```bash
yarn install
```

3. Configure as variáveis de ambiente:
```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas configurações:
- `BASE_URL`: URL do backend.
- `GOOGLE_MAPS_API_KEY`: chave com as APIs Maps SDK for Android e Directions API habilitadas.

Restrinja a chave no Google Cloud às APIs e aplicativos necessários e não a versione. O mapa mostra a rota calculada quando a chave está configurada; Google Maps e Waze também podem ser abertos para navegação guiada.

5. Inicie o projeto:
```bash
expo start
```

## 📁 Estrutura do Projeto

```
CourierApp/
├── src/
│   ├── components/          # Componentes reutilizáveis
│   ├── contexts/           # Contextos React
│   │   ├── AuthContext.js  # Autenticação
│   │   ├── OrderContext.js # Gerenciamento de pedidos
│   │   └── TranslateContext.js
│   ├── config/             # Configurações
│   │   ├── apiAxios.js     # Configuração Axios
│   ├── locales/           # Traduções
│   │   ├── pt-BR.json
│   │   ├── en-US.json
│   │   └── es-LA.json
│   ├── pages/             # Telas do app
│   │   ├── Auth/          # Autenticação
│   │   ├── Dashboard/     # Dashboard principal
│   │   ├── Orders/        # Gerenciamento de pedidos
│   │   ├── Navigation/    # Navegação e mapas
│   │   └── Profile/       # Perfil do usuário
│   ├── routes/            # Navegação
│   ├── services/          # Serviços externos
│   └── utils/            # Utilitários
├── assets/               # Assets (imagens, ícones)
├── App.js               # Componente principal
└── package.json
```

## 🔧 Backend Integration

O backend do CourierApp usa as mesmas tabelas do DeliveryApp e UserApp (`pedidos`, `usuarios`, `deliveries` e `couriers`). Antes de publicar o backend, aplique somente as migrations pendentes, após backup: `backend/migrations/20261210_courier_delivery_tracking.sql` e `backend/migrations/20261210_remove_courier_password.sql`. A primeira adiciona a atribuição do entregador, os estados da coleta/entrega e a última localização do pedido; a segunda remove a senha legada de `couriers`. Não reaplique uma migration já executada.

O login do CourierApp usa o mesmo e-mail e senha do UserApp, validados em `usuarios`. O perfil operacional precisa existir em `couriers` com o mesmo e-mail e estar ativo; essa tabela não armazena senha. O cadastro de perfil valida as credenciais do usuário, e a recuperação de senha atualiza a conta compartilhada em `usuarios`.

O ciclo de entrega considera pedidos `PRONTO_PARA_RETIRADA`, registra a retirada como `SAIU_PARA_ENTREGA` e conclui como `ENTREGUE`. O status detalhado do entregador fica em `COURIER_STATUS`, sem substituir os estados existentes do DeliveryApp.

Principais endpoints autenticados em `backend/src/routes_courierapp.js`:

### Endpoints Principais:
- `POST /api/courier/authenticate` - Autenticação
- `POST /api/courier/register` - Cadastro
- `GET /api/courier/orders/available` - Pedidos prontos para retirada
- `GET /api/courier/orders/accepted` - Pedidos atribuídos ao entregador
- `POST /api/courier/orders/:id/accept` - Aceitar pedido atomicamente
- `PUT /api/courier/orders/:id/pickup/start` - Iniciar deslocamento para coleta
- `PUT /api/courier/orders/:id/pickup/confirm` - Confirmar coleta
- `PUT /api/courier/orders/:id/delivery/start` - Iniciar navegação para entrega
- `PUT /api/courier/orders/:id/delivery/complete` - Confirmar entrega
- `PUT /api/courier/orders/:id/location` - Registrar localização durante a rota
- `GET /api/orders/:id/tracking` - Dados de rastreamento para o cliente ou entregador autorizado

O CourierApp envia localização enquanto a tela de navegação está aberta e em primeiro plano. O UserApp atualiza o mapa a cada 10 segundos e consulta o backend, que valida a propriedade do pedido antes de retornar a posição.

## 🗺️ Google Maps

Para usar a funcionalidade de navegação:

1. Obtenha uma API key no Google Cloud Console
2. Ative as APIs:
   - Maps SDK for Android/iOS
   - Directions API
   - Places API
3. Configure a chave no arquivo `.env`

## 📱 Build e Deploy

### EAS Build
```bash
eas build --platform android
eas build --platform ios
```

Para os mapas nativos em uma build de produção, configure `GOOGLE_MAPS_API_KEY` no ambiente de build do EAS.

## 🐛 Debug e Logs

O app inclui um sistema de logs detalhado:
- Logs salvos no AsyncStorage em produção
- Console logs em desenvolvimento
- Logs específicos para entrega, localização e notificações

Para visualizar logs:
```javascript
import Logger from './src/utils/logger';
const logs = await Logger.getLogs();
```

## 🌐 Internacionalização

Suporte para 3 idiomas:
- Português (pt-BR) - padrão
- Inglês (en-US)
- Espanhol (es-LA)

Para adicionar novos idiomas:
1. Crie arquivo em `src/locales/`
2. Adicione ao array em `TranslateContext.js`
3. Configure no `i18n.js`

## 🔔 Atualizações em tempo real

Os eventos são recebidos via Socket.IO enquanto o app estiver aberto e conectado. Não há notificações quando o app está suspenso ou fechado.

## 📄 Licença

Este projeto é parte do sistema DelireryBairro e está sob licença proprietária.

## 🤝 Contribuição

Para contribuir com o projeto:
1. Fork o repositório
2. Crie uma branch para sua feature
3. Commit suas mudanças
4. Push para a branch
5. Abra um Pull Request

## 📞 Suporte

Para suporte técnico, entre em contato com a equipe de desenvolvimento.