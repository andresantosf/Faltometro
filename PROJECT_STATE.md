# Estado do projeto

## Arquitetura
HTML, CSS e módulos ES, sem etapa de build. Dados estruturais em JSON; registros virão do Firestore.

## Pastas e arquivos
`index.html`, `users.json`, `schedule.json`, `css/{tokens,app}.css`, `js/app.js`,
`js/data/{loader,mock-repository}.js`, `js/ui/{common,profiles,calendar}.js`, `assets/avatars/`.

## Concluído (Build 1)
Seleção de perfil persistida, barra de integrantes (hover e clique), resumo por contagem,
calendário mensal com filtros, detalhe de evento (somente leitura), tema escuro, validação dos JSON.

## Build 2 (código escrito)
Login anônimo, aprovação em tempo real, leitura em tempo real, `saveAttendance`/`saveCall` (transação + histórico, ainda sem tela), `firestore.rules`, testes das regras. SDK em `js/config/firebase-config.js`.
Ainda não executado: testes no emulador e teste contra o Firebase real.

## Build 3 (código escrito)
`js/ui/event-panel.js`: chamada, situação individual, correções e histórico por evento, ao vivo. Regras sem mudança.
Build 2 confirmado funcionando pelo André em localhost. Integrantes: u1 André, u2 Rocha, u3 Frizo, u4 Wallenberg, u5 Pinotti, u6 Lucca.
Testes das regras no emulador ainda não executados.

## Pendente
Build 5: validação completa, testes, publicação.

## Decisões
- Alerta "comprometida" depende das faltas acima do limite; presença confirmada aparece à parte.
- Sem chamada é neutro. `third` ("Assinado por <quem registrou>") conta como presença e não pode ser sobre si mesmo.
- Identidade vem do login Google + `allowedUsers/{email}`; perfil visualizado não muda o autor.

## Banco
- `allowedUsers/{email}`: profileId, active
- `semesters/{s}/events/{e}`: callType, callNote, actorProfileId, deviceUid, updatedAt, lastLogId
- `.../events/{e}/attendance/{profileId}`: status, actorProfileId, deviceUid, updatedAt, lastLogId
- `semesters/{s}/auditLogs/{id}`: eventId, subjectProfileId, actorProfileId, deviceUid, before, after, at

## Build 4 (código escrito)
`js/domain/{attendance,forecast,statistics}.js`, fichas por matéria, alertas, participação (`watchLogs`), registros órfãos.
Testes: `node --test tests/calculations.test.js`. Ainda não testado no navegador. Regras sem mudança.
- "Próximo do limite": 75% do limite usado. Sem registro em evento não encerrado conta como futuro.
- `noCallPolicy` e `absencePolicy`: só `neutral` e `hours`.
Próxima etapa: Build 5.

## Build 5 (em validação)
Interface testada em navegador com Firestore simulado (1280 e 360 px): carregar, registrar falta e abrir ficha, sem erros. No celular o calendário vem antes da ficha.
Regras: emulador não pôde rodar no ambiente de desenvolvimento; fluxo em `.github/workflows/testes.yml`, ainda não executado.
Pendente: rodar o fluxo, teste com dois aparelhos reais, dados reais no `schedule.json`.
