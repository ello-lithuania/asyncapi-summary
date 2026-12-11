# asyncapi-summary

Turns an [AsyncAPI](https://www.asyncapi.com) 2.x or 3.x document into a short Markdown summary: servers, operations and message fields.

**Try it in the browser:** [kokybiskasvetaine.lt/dev/asyncapi-summary](https://kokybiskasvetaine.lt/dev/asyncapi-summary/)

## Command line

```sh
npx github:ello-lithuania/asyncapi-summary asyncapi.yaml > SUMMARY.md
```

## As a library

```js
const { summarize } = require('asyncapi-summary');
const markdown = summarize(parsedDocument);
```

## Example output

```markdown
## Operations

| Operation | Action | Channel | Messages | Description |
|---|---|---|---|---|
| publishOrderCreated | send | shop.order.created | OrderCreated | Sent after a customer pays. |

## Messages

### OrderCreated

| Field | Type | Required | Description |
|---|---|---|---|
| orderId | string (uuid) | yes |  |
| total | number | yes | Amount in euros. |
```

Local references (`#/...`) are followed; references to other files are not, bundle such documents first.

## Development

```sh
npm install
npm test
```

Made by Justas at [kokybiskasvetaine.lt](https://kokybiskasvetaine.lt/). MIT license.
