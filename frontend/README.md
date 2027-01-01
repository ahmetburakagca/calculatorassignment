# Calculator frontend

The React + TypeScript interface of the calculator. It sends every calculation to the Go backend in `../backend` and shows the answer.

```sh
npm install
npm run dev              # http://localhost:5173
npm test                 # unit tests
npm run test:coverage    # unit tests + coverage report in coverage/
npm run lint
npm run build            # type-check + production build
```

How to run the backend, the API it exposes, configuration, and how the frontend is organised are described in the [README at the repository root](../README.md).
