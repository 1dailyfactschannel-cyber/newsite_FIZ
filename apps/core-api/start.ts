import { createCoreApp } from "./main";

const app = await createCoreApp();
await app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
