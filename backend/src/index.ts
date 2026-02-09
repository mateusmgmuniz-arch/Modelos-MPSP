import dotenv from "dotenv";
import { initDb } from "./db.js";
import { seedIfEmpty } from "./seeds.js";
import { createApp } from "./app.js";

dotenv.config();

initDb();
seedIfEmpty();

const app = createApp();
const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`API pronta em http://localhost:${port}`);
});
