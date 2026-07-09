import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { SESSION_SECRET } from "./config/users.js";
import authRouter from "./routes/auth.js";
import conversationsRouter from "./routes/conversations.js";

const app = express();
const PORT = process.env.PORT || 3001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(cookieParser(SESSION_SECRET));

app.use("/api/auth", authRouter);
app.use("/api/conversations", conversationsRouter);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
