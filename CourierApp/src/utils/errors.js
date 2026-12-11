export function getApiErrorCode(error) {
  return error?.response?.data?.error || '';
}

export function getApiErrorMessage(error, fallback) {
  const code = getApiErrorCode(error);
  const messages = {
    INVALID_CREDENTIALS: 'E-mail ou senha inválidos.',
    COURIER_SCHEMA_NOT_READY: 'O backend ainda não está com o schema do CourierApp aplicado.',
    COURIER_PROFILE_REQUIRED: 'Esta conta ainda não possui perfil de entregador. Faça sua inscrição.',
    COURIER_PROFILE_PENDING: 'Seu perfil de entregador aguarda aprovação do Delivery.',
    COURIER_PROFILE_DISABLED: 'Seu perfil de entregador está desativado. Fale com o Delivery.',
    COURIER_AUTHENTICATION_REQUIRED: 'Entre novamente para acessar o CourierApp.',
    COURIER_MUST_BE_ONLINE: 'Fique online antes de aceitar um pedido.',
    COURIER_DELIVERY_IN_PROGRESS: 'Conclua a entrega em andamento antes de alterar sua disponibilidade.',
    USER_ACCOUNT_DISABLED: 'Esta conta está desativada. Entre em contato com o suporte.',
    INVALID_REGISTRATION_DATA: 'Confira os dados informados.',
    USER_ACCOUNT_NOT_FOUND: 'Crie primeiro uma conta no UserApp para se inscrever como entregador.',
    EMAIL_ALREADY_REGISTERED: 'Esta conta já possui um perfil de entregador.',
    INVALID_OR_EXPIRED_RESET_CODE: 'O código é inválido ou expirou.',
    ORDER_NOT_AVAILABLE: 'Este pedido acabou de ser aceito por outro entregador.',
    INVALID_ORDER_STATUS: 'O pedido não está na etapa esperada para esta ação.'
  };
  return messages[code] || fallback;
}
