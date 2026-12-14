# Tests

Run the Semana 11 parser/runtime regression tests without installing extra packages:

```powershell
node --test tests/semana-11-functions.test.mjs
```

The test runner uses Node's built-in `node:test` and the repository's existing Vite dependency to load TypeScript modules. Functional cases and their status are recorded in [manual-tests/semana-11-funciones.md](manual-tests/semana-11-funciones.md).

The suite covers isolated subprogram calls, argument/return restrictions, nested and recursive calls, local arrays and matrices, interactive input, and cancellation scheduled on a separate event-loop task.
