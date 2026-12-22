# Rotas da API

Corpo e resposta são JSON. As rotas marcadas com 🔒 exigem o cabeçalho `Authorization: Bearer <token>`.

Erros têm sempre o formato `{ "message": "..." }`, com texto pronto para mostrar na tela:

| Código | Significado |
|---|---|
| 400 | Dados inválidos ou vínculo impossível |
| 401 | Credenciais erradas, token ausente ou sessão expirada |
| 403 | Senha incorreta ao excluir a conta |
| 404 | Pessoa inexistente ou de outra conta |
| 409 | Conflito: e-mail já usado, vínculo repetido ou limite atingido |
| 413 | Requisição maior que 50 KB |
| 429 | Muitas tentativas |

## Contas

| Rota | Corpo | Resposta |
|---|---|---|
| `POST /api/auth/register` | `name`, `email`, `password` (8 caracteres ou mais) | 201 `{ token, user }` |
| `POST /api/auth/login` | `email`, `password` | 200 `{ token, user }` |
| `POST /api/auth/guest` | nenhum | 201 `{ token, user }` com família fictícia |
| `GET /api/auth/me` 🔒 | nenhum | 200 `user` |
| `PATCH /api/auth/me` 🔒 | `focusMember`: id da pessoa central | 200 `user` |
| `DELETE /api/auth/me` 🔒 | `password` (visitantes não precisam) | 204; apaga também a árvore |

O token vale 7 dias, ou 24 horas para visitantes. Cadastro, entrada e exclusão aceitam 20 tentativas a cada 15 minutos por IP; o modo visitante, 20 por hora.

## Pessoas

```json
{
  "id": "6b29b94432e6d711f503e71e",
  "name": "Marina Nogueira",
  "gender": "feminino",
  "birthDate": "1984-05-10",
  "deathDate": null,
  "birthPlace": "Salvador, BA",
  "notes": "",
  "parents": [{ "id": "6b29b94432e6d711f503e720", "type": "biologica" }],
  "partners": ["6b29b94432e6d711f503e722"]
}
```

- `gender`: `feminino`, `masculino`, `outro` ou `nao_informado`.
- `birthDate` e `deathDate`: `AAAA`, `AAAA-MM`, `AAAA-MM-DD` ou `null`.
- `parents[].type`: `biologica` ou `adotiva`.

| Rota | O que faz |
|---|---|
| `GET /api/members` 🔒 | Lista todas as pessoas da conta |
| `POST /api/members` 🔒 | Cria uma pessoa, já ligada a outra se `link` for enviado |
| `PUT /api/members/:id` 🔒 | Altera os campos enviados |
| `DELETE /api/members/:id` 🔒 | Exclui a pessoa e os vínculos dela |
| `POST /api/members/:id/links` 🔒 | Liga duas pessoas que já existem |
| `DELETE /api/members/:id/links/:targetId` 🔒 | Desfaz o vínculo direto entre as duas |

Todas as escritas devolvem `{ id, members }`, com a lista completa já atualizada.

## Vínculos

`relation` diz o que a pessoa nova (ou `targetId`) é da pessoa de referência:

| `relation` | Significado | Campos opcionais |
|---|---|---|
| `parent` | Pai ou mãe | `type` |
| `child` | Filho ou filha | `type`, `otherParentId` |
| `partner` | Cônjuge | |
| `sibling` | Irmão ou irmã | `parentIds`: pais em comum; sem ele, todos |

Criar uma filha de Marina e Tomás:

```http
POST /api/members
{
  "name": "Iara Moreira",
  "birthDate": "2012",
  "link": { "memberId": "<Marina>", "relation": "child", "otherParentId": "<Tomás>" }
}
```

Registrar que Caio, já cadastrado, é irmão de Marina:

```http
POST /api/members/<Marina>/links
{ "targetId": "<Caio>", "relation": "sibling" }
```

Irmãos não têm vínculo próprio no banco: eles compartilham pais. Por isso a pessoa de referência precisa ter ao menos um pai ou mãe cadastrado.
