# Contador de Faltas

Estimativa de frequência para um grupo fechado. **Não é registro oficial da UFMG.**

## Testar no computador
Abrir o `index.html` com duplo clique não funciona. Na pasta do projeto, rode
`python -m http.server 8000` e acesse http://localhost:8000

## Publicar no GitHub Pages
1. Crie um repositório público e envie o conteúdo desta pasta para a raiz (inclusive `.nojekyll`).
2. Em Settings > Pages, escolha "Deploy from a branch", branch `main`, pasta `/ (root)`.
3. Para atualizar, edite os arquivos pelo GitHub e aguarde a publicação.

Tudo no repositório é público: use apelidos e avatares.

## Matérias e horários (`schedule.json`)
| Campo | Significado |
|---|---|
| `totalWorkloadMinutes` | Carga total em minutos (60 h = 3600) |
| `activityCountsAsAttendance` | Padrão da matéria: atividade entregue conta? |
| `countsAsAttendance` | Opcional no evento, vale mais que o padrão |
| `date`, `startTime`, `endTime` | `AAAA-MM-DD` e `HH:MM` |
| `durationMinutes` | Duração usada nos cálculos (desconte intervalos) |
| `type` | `class`, `exam`, `activity` ou `other` |
| `description` | Opcional |

**Nunca mude nem reaproveite um `id`**: os registros do banco dependem dele. Nome, data e horário podem mudar.

## Nomes e fotos (`users.json`)
Edite `name`, `color` e `order`. Coloque a foto em `assets/avatars/` e ajuste `photo`. Mantenha os `id` de `u1` a `u6`.

## Firebase
1. Authentication > Sign-in method: ative **Anônimo**.
2. Firestore Database: crie o banco `(default)` em `southamerica-east1`, modo de produção.
3. Firestore > Regras: cole todo o `firestore.rules` e publique.

### Aprovar um aparelho
Abra o site nele e copie o UID. No Firestore, crie a coleção `allowedDevices`, com um documento cujo ID é o UID e os campos `profileId` (string, `u1` a `u6`), `active` (boolean, `true`) e `createdAt` (timestamp).
Para bloquear, mude `active` para `false`. A aprovação identifica o navegador, não a pessoa.

### Testar as regras (Node e Java 21 instalados)
`cd tests`, `npm install`, `npm test`

`countsTowardAttendance: false` em um evento o tira da frequência.

## Antes de divulgar o link
1. No GitHub, aba **Actions**, confira se o fluxo "Testes" ficou verde (roda cálculos e regras). Se a pasta `.github` não subir pelo navegador, crie o arquivo `.github/workflows/testes.yml` em "Add file > Create new file".
2. Publique o `firestore.rules` atual no console.
3. Troque os dados fictícios do `schedule.json`, use um `semester` novo (ex.: `2027-1`) e apague o aviso "ainda são fictícias" no `index.html`.
4. No endereço publicado, aprove cada aparelho (o UID muda em relação ao localhost).
5. Com dois aparelhos abertos, marque uma falta em um e veja aparecer no outro. Depois corrija e confira o histórico.
6. Desative um aparelho (`active: false`) e confirme que ele perde o acesso.
