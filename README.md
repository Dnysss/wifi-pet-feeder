# WiFi Pet Feeder

Sistema de alimentação automática para cães e gatos desenvolvido utilizando conceitos de Internet das Coisas (IoT). O projeto utiliza um ESP32 para controlar um motor responsável pela liberação de ração, permitindo configurar horários e dias de alimentação através de um aplicativo mobile.

A comunicação entre o aplicativo e o dispositivo é realizada utilizando o protocolo MQTT, por meio de um broker hospedado no HiveMQ Cloud.

## Funcionalidades

- Cadastro e edição de horários de alimentação.
- Configuração dos dias da semana.
- Definição da duração de funcionamento do motor.
- Acionamento manual do motor pelo aplicativo.
- Monitoramento do estado do alimentador.
- Configuração da rede Wi-Fi do ESP32 pelo aplicativo.
- Comunicação em tempo real utilizando MQTT.
- Sincronização dos agendamentos entre aplicativo e ESP32.
- Armazenamento persistente dos agendamentos na memória NVS.
- Confirmação de gravação dos dados através de ACK.
- Recuperação dos agendamentos após reinicialização do ESP32.

## Arquitetura do projeto

O sistema é dividido em duas partes principais: aplicativo mobile e firmware embarcado.

### 1. Aplicativo mobile

Desenvolvido utilizando React Native com Expo e TypeScript.

O aplicativo é responsável por:

- Gerenciar os agendamentos de alimentação.
- Enviar comandos de acionamento manual.
- Receber atualizações de estado do ESP32.
- Consultar os agendamentos armazenados no dispositivo.
- Sincronizar alterações e verificar a confirmação de gravação.
- Enviar credenciais Wi-Fi para o ESP32 durante a configuração inicial.

### 2. Firmware ESP32

O firmware é responsável pelo controle do alimentador e pela execução dos horários programados.

Principais componentes:

- ESP32 DevKit V1.
- Motor de passo 28BYJ-48 (5V).
- Driver ULN2003.
- Biblioteca AccelStepper.
- Biblioteca PubSubClient.
- Biblioteca ArduinoJson.
- Biblioteca Preferences (NVS).
- WiFiClientSecure para comunicação TLS.

O ESP32 executa os agendamentos de forma independente do aplicativo. Os dados são armazenados na memória não volátil, permitindo que o dispositivo continue funcionando mesmo quando o aplicativo estiver fechado.

O controle dos horários utiliza a sincronização de tempo através do protocolo NTP.

## Hospedagem e infraestrutura

A comunicação MQTT é hospedada no **HiveMQ Cloud**, que disponibiliza um broker MQTT na nuvem.

O broker funciona como intermediário entre o aplicativo mobile e o ESP32, recebendo e encaminhando as mensagens publicadas nos tópicos utilizados pelo sistema.

As conexões utilizam:

- Aplicativo: MQTT sobre WebSocket seguro (WSS).
- ESP32: MQTT com TLS, utilizando a porta 8883.

O projeto não utiliza um backend próprio para a comunicação. O HiveMQ Cloud é responsável pelo serviço de mensagem.

Além disso, o ESP32 disponibiliza um servidor HTTP local, utilizado exclusivamente para receber as credenciais da rede Wi-Fi durante a configuração do dispositivo.

## Comunicação MQTT

A comunicação entre o aplicativo e o ESP32 utiliza o protocolo MQTT, através do HiveMQ Cloud.

### Tópicos utilizados

| `denys/alimentador/comando` | Envio de comandos para controle manual do motor. |
| `denys/alimentador/status` | Atualização do estado de funcionamento do alimentador. |
| `denys/alimentador/agendamentos` | Envio da lista de agendamentos para o ESP32. |
| `denys/alimentador/agendamentos/solicitar` | Solicitação dos agendamentos armazenados na NVS. |
| `denys/alimentador/agendamentos/resposta` | Retorno dos agendamentos armazenados no ESP32. |
| `denys/alimentador/agendamentos/ack` | Confirmação do processamento e gravação dos agendamentos. |
| `denys/alimentador/presenca` | Informação sobre a disponibilidade do ESP32. |

### Direção das mensagens

| `comando` | Aplicativo | ESP32 |
| `status` | ESP32 | Aplicativo |
| `agendamentos` | Aplicativo | ESP32 |
| `agendamentos/solicitar` | Aplicativo | ESP32 |
| `agendamentos/resposta` | ESP32 | Aplicativo |
| `agendamentos/ack` | ESP32 | Aplicativo |
| `presenca` | ESP32 | Aplicativo |

### Funcionamento da comunicação

1. O aplicativo estabelece uma conexão MQTT com o HiveMQ Cloud.
2. O ESP32 também se conecta ao broker utilizando TLS.
3. O aplicativo se inscreve nos tópicos de status, resposta, presença e ACK.
4. O ESP32 se inscreve nos tópicos de comando, agendamentos e solicitação.
5. As mensagens são publicadas e encaminhadas conforme os tópicos utilizados.
6. O ESP32 processa os comandos e mantém os agendamentos armazenados na NVS.

## Estrutura dos dados JSON

Os agendamentos são representados por objetos JSON contendo as informações necessárias para sua execução.

### Estrutura de um agendamento

| Campo | Tipo | Descrição |
| `id` | String | Identificador único do agendamento. |
| `time` | String | Horário de execução no formato HH:mm. |
| `durationSeconds` | Number | Tempo de funcionamento do motor em segundos. |
| `enabled` | Boolean | Indica se o agendamento está ativo. |
| `days` | Array | Dias da semana em que o agendamento será executado. |

Exemplo:

```json
{
  "id": "feed-001",
  "time": "09:20",
  "durationSeconds": 5,
  "enabled": true,
  "days": ["mon", "wed", "fri"]
}
```

Os dias da semana utilizam as seguintes identificações:

| `mon` | Segunda-feira |
| `tue` | Terça-feira |
| `wed` | Quarta-feira |
| `thu` | Quinta-feira |
| `fri` | Sexta-feira |
| `sat` | Sábado |
| `sun` | Domingo |


### Envio dos agendamentos

Quando o usuário adiciona, edita, ativa, desativa ou remove um agendamento, o aplicativo envia a lista atualizada para o ESP32.

A mensagem publicada contém três campos principais:

- `requestId`: identificador único da operação.
- `revision`: número da versão da lista de agendamentos.
- `feeds`: lista completa dos agendamentos.

Exemplo:

```json
{
  "requestId": "1730000000000-a1b2c3",
  "revision": 1,
  "feeds": [
    {
      "id": "feed-001",
      "time": "09:20",
      "durationSeconds": 5,
      "enabled": true,
      "days": ["mon", "wed", "fri"]
    }
  ]
}
```

A cada nova sincronização, a revisão é incrementada. O ESP32 verifica se a versão recebida corresponde à próxima revisão esperada antes de permitir a gravação.

### Solicitação dos agendamentos

Quando o aplicativo precisa recuperar os dados armazenados no ESP32, publica uma solicitação contendo um identificador de consulta.

Tópico:

`denys/alimentador/agendamentos/solicitar`

Exemplo:

```json
{
  "queryId": "consulta-001"
}
```

O `queryId` permite identificar a resposta correspondente à solicitação realizada pelo aplicativo.

### Resposta dos agendamentos

Após receber a solicitação, o ESP32 consulta a NVS e publica os dados armazenados.

Tópico:

`denys/alimentador/agendamentos/resposta`

Exemplo:

```json
{
  "revision": 1,
  "requestId": "1730000000000-a1b2c3",
  "queryId": "consulta-001",
  "feeds": [
    {
      "id": "feed-001",
      "time": "09:20",
      "durationSeconds": 5,
      "enabled": true,
      "days": ["mon", "wed", "fri"]
    }
  ]
}
```

O aplicativo verifica o `queryId`, a revisão e os dados recebidos antes de atualizar sua lista de agendamentos.

## Funcionamento do ACK

O ACK (Acknowledgement) é um mecanismo de confirmação utilizado para verificar se os agendamentos enviados pelo aplicativo foram efetivamente processados e armazenados pelo ESP32.

O funcionamento ocorre da seguinte maneira:

1. O aplicativo envia a lista de agendamentos com um `requestId` e uma `revision`.
2. O ESP32 recebe e valida os dados.
3. O dispositivo verifica se a revisão recebida corresponde à próxima versão esperada.
4. Os dados são gravados na memória NVS.
5. O ESP32 realiza uma leitura do registro para verificar se a gravação foi concluída corretamente.
6. Os agendamentos são carregados novamente na memória de execução.
7. O ESP32 publica o ACK confirmando a operação.
8. O aplicativo verifica se o `requestId` e a `revision` recebidos correspondem à operação pendente.

### Estrutura do ACK

Tópico:

`denys/alimentador/agendamentos/ack`

Exemplo de confirmação:

```json
{
  "requestId": "1730000000000-a1b2c3",
  "revision": 1,
  "status": "saved"
}
```

O campo `status` pode apresentar dois valores:

- `saved`: indica que os agendamentos foram armazenados corretamente.
- `rejected`: indica que a operação foi rejeitada pelo ESP32.

### Tratamento de falhas

O aplicativo possui um tempo limite de 10 segundos para receber o ACK.

Caso a confirmação não seja recebida, o aplicativo não considera automaticamente que a gravação falhou. A operação passa a ser tratada como um salvamento incerto.

Nesse caso:

1. O aplicativo solicita novamente os agendamentos armazenados na NVS.
2. O ESP32 retorna a lista juntamente com a revisão e o último `requestId`.
3. O aplicativo compara essas informações com a operação que estava pendente.
4. Se os dados corresponderem, o salvamento é considerado confirmado.
5. Caso exista alguma divergência, o aplicativo mantém a operação pendente de verificação.

Esse processo evita que uma falha na comunicação MQTT provoque a perda ou substituição indevida dos agendamentos.

## Armazenamento NVS

A NVS (Non-Volatile Storage) é uma memória não volátil disponível no ESP32, utilizada para armazenar informações que precisam permanecer salvas mesmo após o desligamento ou reinicialização do dispositivo.

O projeto utiliza a biblioteca `Preferences` para realizar o armazenamento.

### Armazenamento dos agendamentos

Os agendamentos são armazenados utilizando:

- Namespace: `feeder`
- Chave: `schedule_v2`

O registro salvo contém:

```json
{
  "revision": 1,
  "requestId": "1730000000000-a1b2c3",
  "feeds": [
    {
      "id": "feed-001",
      "time": "09:20",
      "durationSeconds": 5,
      "enabled": true,
      "days": ["mon", "wed", "fri"]
    }
  ]
}
```

O armazenamento inclui os agendamentos, a revisão atual e o identificador da última operação.

Antes de confirmar a gravação, o ESP32 realiza uma leitura do registro para verificar se os dados gravados correspondem aos dados enviados.

O dispositivo também realiza a recuperação dos agendamentos durante sua inicialização.

### Armazenamento das credenciais Wi-Fi

As credenciais da rede Wi-Fi são armazenadas separadamente:

- Namespace: `wifi-config`
- Chave: `ssid`
- Chave: `senha`

Isso permite que o ESP32 recupere automaticamente as informações da rede após uma reinicialização.

### Limite de armazenamento

O firmware permite armazenar até 15 agendamentos simultaneamente.

## Configuração da rede Wi-Fi

O ESP32 possui um ponto de acesso próprio utilizado durante a configuração inicial da rede Wi-Fi.

### Ponto de acesso

Ao iniciar, o dispositivo disponibiliza uma rede com as seguintes informações:

| Nome da rede | `Alimentador-ESP32` |
| Senha inicial | `alimentador123` |
| Endereço IP | `192.168.4.1` |

A senha apresentada corresponde à configuração atual do firmware e deve ser alterada antes de uma implantação pública.

### Envio das credenciais

1. O usuário conecta o celular à rede Wi-Fi disponibilizada pelo ESP32.
2. No aplicativo, acessa a tela de configuração Wi-Fi.
3. Informa o nome e a senha da rede desejada.
4. O aplicativo realiza uma requisição HTTP POST para:

`http://192.168.4.1/configurar`

5. As credenciais são enviadas no formato JSON.

Exemplo:

```json
{
  "ssid": "MinhaRede",
  "senha": "minhaSenha"
}
```

6. O ESP32 recebe as informações e armazena as credenciais na NVS.
7. O dispositivo utiliza os dados recebidos para estabelecer conexão com a rede Wi-Fi configurada.

## Configuração do ESP32

### Componentes necessários

- ESP32 DevKit V1.
- Motor de passo 28BYJ-48 (5V).
- Driver ULN2003.
- Cabo USB para programação.

### Ligações do motor

| ULN2003 | ESP32 |
| IN1 | GPIO 2 |
| IN2 | GPIO 5 |
| IN3 | GPIO 4 |
| IN4 | GPIO 13 |

O controle do motor é realizado utilizando a biblioteca AccelStepper, configurada no modo `FULL4WIRE`.

### Configuração do firmware

Antes de enviar o código para o ESP32, configure:

- Endereço do broker HiveMQ Cloud.
- Usuário MQTT.
- Senha MQTT.
- Certificado raiz utilizado na conexão TLS.

As credenciais devem ser configuradas localmente e não devem ser publicadas no GitHub.

### Bibliotecas necessárias

- WiFi
- WebServer
- PubSubClient
- AccelStepper
- WiFiClientSecure
- Preferences
- ArduinoJson
- time

As bibliotecas WiFi, WebServer, WiFiClientSecure, Preferences e time fazem parte do ambiente ESP32 utilizado na Arduino IDE.

## Como executar o projeto

### 1. Clonar o repositório

```bash
git clone https://github.com/Dnysss/wifi-pet-feeder.git
```

Entrar na pasta:

```bash
cd wifi-pet-feeder
```

### 2. Configurar o aplicativo mobile

Instalar as dependências:

```bash
npm install
```

Criar o arquivo `.env` utilizando o exemplo disponibilizado:

```bash
cp .env.example .env
```

Preencher as variáveis de ambiente:

```env
EXPO_PUBLIC_MQTT_BROKER=
EXPO_PUBLIC_MQTT_USERNAME=
EXPO_PUBLIC_MQTT_PASSWORD=
```

As informações de conexão podem ser obtidas no painel do HiveMQ Cloud. O endereço utilizado pelo aplicativo deve corresponder ao endpoint WebSocket seguro do broker.

Iniciar o aplicativo:

```bash
npx expo start
```

### 3. Configurar o ESP32

1. Abrir a pasta `esp32` na Arduino IDE.
2. Instalar as bibliotecas necessárias.
3. Configurar as credenciais do HiveMQ Cloud.
4. Inserir o certificado raiz TLS.
5. Selecionar a placa ESP32 Dev Module.
6. Selecionar a porta serial correspondente.
7. Compilar e enviar o firmware para o dispositivo.

### 4. Conectar o alimentador

1. Ligar o ESP32.
2. Conectar o celular à rede `Alimentador-ESP32`.
3. Abrir a tela de configuração Wi-Fi no aplicativo.
4. Informar as credenciais da rede desejada.
5. Aguardar o ESP32 estabelecer conexão com a internet.
6. Verificar a conexão MQTT com o HiveMQ Cloud.

### 5. Utilizar o sistema

Após estabelecer as conexões:

1. Verifique se o alimentador está online.
2. Cadastre um horário de alimentação.
3. Selecione os dias da semana.
4. Defina a duração de funcionamento do motor.
5. Aguarde a confirmação de gravação enviada pelo ESP32.
6. O dispositivo estará pronto para executar os agendamentos.

## Tecnologias utilizadas

| React Native | Desenvolvimento mobile |
| Expo | Ambiente de desenvolvimento |
| TypeScript | Desenvolvimento e tipagem |
| ESP32 | Controle do alimentador |
| MQTT | Comunicação entre os componentes |
| HiveMQ Cloud | Hospedagem do broker MQTT |
| WebSocket seguro (WSS) | Comunicação MQTT do aplicativo |
| TLS | Segurança da conexão MQTT |
| Arduino IDE | Desenvolvimento do firmware |
| AccelStepper | Controle do motor |
| ArduinoJson | Manipulação de dados JSON |
| Preferences / NVS | Armazenamento persistente |
| NTP | Sincronização de horário |

## Informações adicionais

Desenvolvido como projeto acadêmico do curso de Tecnologia em Sistemas para Internet (TSI), com foco na aplicação de conceitos de Internet das Coisas, comunicação MQTT, desenvolvimento mobile e sistemas embarcados.