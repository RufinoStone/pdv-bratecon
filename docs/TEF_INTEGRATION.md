# Integração com TEF (Transferência Eletrônica de Fundos)

## Visão Geral

O sistema PDV inclui integração completa com TEF para processamento de pagamentos por cartão de débito e crédito. A implementação suporta os principais padrões utilizados no Brasil.

## Tipos de Integração Suportados

### 1. TEF por Arquivo (Padrão Brasileiro)
- Comunicação via arquivos texto no diretório TEF
- Compatible com SiTef, CliSiTef, PayGo, etc.
- Formato de arquivo: `IntPos.001`, `IntPos.002`, etc.

### 2. Principais Empresas/Adquirentes
- **Stone** - API REST
- **Cielo** - API E-Commerce
- **Rede** - WebService
- **PagSeguro** - API REST
- **PayPal** - SDK JavaScript
- **Mercado Pago** - API REST

## Configuração

### 1. Configurar Diretório TEF
```bash
# Criar diretório TEF (geralmente configurado pela operadora)
mkdir C:\TEF\

# Dar permissões de leitura/escrita para o sistema
```

### 2. Variáveis de Ambiente
```env
TEF_PATH=C:\TEF\
TEF_ESTABELECIMENTO=000000000000000
```

### 3. Instalar Software da Operadora
- **SiTef**: Instalar CliSiTef ou SiTef
- **Stone**: Configurar Stone Hub
- **Cielo**: Instalar Cielo LIO ou E-Commerce
- **Rede**: Configurar Komerci Integrado

## Fluxo de Pagamento

### 1. Inicialização
```javascript
// Verificar disponibilidade do TEF
const disponivel = await TEF.verificarDisponibilidade();

if (disponivel) {
    // TEF disponível para uso
    console.log('TEF inicializado com sucesso');
}
```

### 2. Processar Pagamento
```javascript
try {
    const resultado = await TEF.processarPagamento(
        valor,           // Valor em reais (ex: 10.50)
        '04',           // Tipo: '03'=Crédito, '04'=Débito
        {
            cupom: '123456',        // Número do cupom fiscal
            documento: '12345678901', // CPF do cliente
            parcelas: '001'         // Número de parcelas
        }
    );

    if (resultado.aprovada) {
        console.log('Pagamento aprovado:', resultado);
        // Finalizar venda no sistema
    }
} catch (error) {
    console.error('Erro no pagamento:', error.message);
}
```

### 3. Dados Retornados
```javascript
{
    aprovada: true,
    nsu: "123456789",
    autorizacao: "987654",
    bandeira: "VISA",
    rede: "CIELO",
    valor: 10.50,
    data_hora: "01/08/2025 14:30:25",
    comprovante_estabelecimento: "...",
    comprovante_cliente: "..."
}
```

## Tipos de Transação

### Códigos de Transação TEF
- **'01'** - Crédito à Vista
- **'02'** - Débito à Vista  
- **'03'** - Crédito Parcelado
- **'04'** - Débito à Vista
- **'20'** - Pix (quando suportado)

### Formas de Pagamento no Sistema
```javascript
const formasPagamento = {
    'dinheiro': 'Dinheiro',
    'cartao_debito': 'Cartão de Débito',
    'cartao_credito': 'Cartão de Crédito', 
    'pix': 'PIX'
};
```

## Tratamento de Erros

### Erros Comuns
1. **TEF não disponível**: Diretório TEF não encontrado
2. **Timeout**: Transação demorou mais que 5 minutos
3. **Transação negada**: Problema com o cartão/saldo
4. **Comunicação**: Falha na comunicação com a operadora

### Códigos de Resposta
- **'0'** - Transação aprovada
- **'1'** - Transação negada
- **'2'** - Timeout na comunicação
- **'3'** - Erro na comunicação
- **'9'** - Operação cancelada

## Segurança

### 1. Dados Sensíveis
- Nunca armazenar dados do cartão
- Usar apenas NSU e código de autorização
- Logs devem ser criptografados

### 2. Certificados
- Verificar certificados SSL/TLS
- Validar assinaturas digitais
- Usar conexões seguras (HTTPS)

### 3. Compliance PCI DSS
- Seguir padrões PCI DSS
- Auditorias regulares
- Testes de penetração

## Exemplos de Implementação

### 1. Integração com Stone
```javascript
const stone = require('@stone-co/nodejs-sdk');

async function processarPagamentoStone(valor, cartao) {
    try {
        const response = await stone.transactions.create({
            amount: valor * 100, // Valor em centavos
            payment_method: 'credit_card',
            credit_card: cartao
        });
        
        return response;
    } catch (error) {
        throw new Error('Erro Stone: ' + error.message);
    }
}
```

### 2. Integração com Cielo
```javascript
const cielo = require('cielo-sdk');

async function processarPagamentoCielo(valor, cartao) {
    try {
        const payment = {
            Type: 'CreditCard',
            Amount: valor * 100,
            CreditCard: cartao
        };
        
        const response = await cielo.createPayment(payment);
        return response;
    } catch (error) {
        throw new Error('Erro Cielo: ' + error.message);
    }
}
```

### 3. TEF via Arquivo (Implementação Atual)
```javascript
// Arquivo de requisição: IntPos.001
000-000 = CRT
001-000 = 000000001050  // R$ 10,50 em centavos
002-000 = 04            // Débito à vista
003-000 = 123456        // Cupom fiscal
004-000 = 12345678901   // CPF
999-999 = 0             // Fim do arquivo

// Arquivo de resposta: IntPos.001
009-000 = 0             // 0=Aprovada
012-000 = 123456789     // NSU
013-000 = 987654        // Autorização
014-000 = CIELO         // Rede
015-000 = VISA          // Bandeira
```

## Monitoramento e Logs

### 1. Logs de Transação
```javascript
{
    timestamp: '2025-08-01T14:30:25Z',
    tipo: 'tef_pagamento',
    valor: 10.50,
    forma_pagamento: 'cartao_debito',
    nsu: '123456789',
    autorizacao: '987654',
    status: 'aprovada'
}
```

### 2. Métricas Importantes
- Taxa de aprovação por operadora
- Tempo médio de transação
- Falhas de comunicação
- Volume por forma de pagamento

## Manutenção

### 1. Backup dos Dados
- Backup diário das transações
- Histórico de 7 anos (Lei brasileira)
- Backup criptografado

### 2. Atualizações
- Versões do software TEF
- Certificados de segurança
- Parâmetros das operadoras

### 3. Testes
- Testes diários de conectividade
- Transações de teste mensais
- Simulação de falhas

## Suporte e Contatos

### Operadoras Principais
- **Stone**: suporte@stone.com.br
- **Cielo**: suporte.cielo.com.br
- **Rede**: rede.com.br/suporte
- **SiTef**: suporte@software-express.com.br

### Documentação Técnica
- [Manual TEF Padrão Brasileiro](url)
- [API Stone](https://docs.stone.com.br)
- [API Cielo](https://developercielo.github.io)
- [SDK Rede](https://desenvolvedores.rede.com.br)
