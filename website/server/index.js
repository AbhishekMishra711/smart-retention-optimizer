import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { rateLimit } from "express-rate-limit";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB, isMongoConnected } from "./db.js";
import { ChatSession } from "./models/ChatSession.js";
import { Simulation } from "./models/Simulation.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = process.env.VERCEL
  ? path.join("/tmp", "retention_store.json")
  : path.join(__dirname, "data", "store.json");

const app = express();
const PORT = process.env.PORT || 5000;
const ML_URL = (
  process.env.ML_SERVICE_BASE_URL ||
  process.env.ML_SERVICE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 250,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests from this IP. Please try again in a few minutes." },
});

const computeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Experiment rate limit reached (120 runs per 10 mins). Please pause briefly." },
});

app.use("/api", generalLimiter);
app.use(["/api/simulate", "/api/predict", "/api/chat", "/api/export-targets"], computeLimiter);

function readLocalStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { simulations: [], chats: {} };
    }
    return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
  } catch {
    return { simulations: [], chats: {} };
  }
}

function writeLocalStore(data) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
}

async function proxyML(endpoint, options = {}) {
  const resp = await fetch(`${ML_URL}${endpoint}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`ML Service ${resp.status}: ${errText}`);
  }
  return resp.json();
}

app.use("/api", async (_req, _res, next) => {
  await connectDB();
  next();
});

app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "Retention Express Gateway", health: "/api/health" });
});

app.get("/api/health", async (_req, res) => {
  try {
    const ml = await proxyML("/health");
    res.json({ status: "ok", mongo: isMongoConnected(), ml });
  } catch (err) {
    res.status(503).json({ status: "degraded", mongo: isMongoConnected(), error: err.message });
  }
});

app.get("/api/overview", async (_req, res) => {
  try {
    res.json(await proxyML("/api/overview"));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post("/api/simulate", async (req, res) => {
  try {
    const data = await proxyML("/api/simulate", {
      method: "POST",
      body: JSON.stringify(req.body),
    });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post("/api/export-targets", async (req, res) => {
  try {
    const resp = await fetch(`${ML_URL}/api/export-targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    if (!resp.ok) throw new Error(`ML Service ${resp.status}`);
    const csv = await resp.text();
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=campaign_target_list.csv");
    res.send(csv);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get("/api/customers", async (req, res) => {
  try {
    const qs = new URLSearchParams(req.query).toString();
    res.json(await proxyML(`/api/customers?${qs}`));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get("/api/customers/:id", async (req, res) => {
  try {
    res.json(await proxyML(`/api/customers/${req.params.id}`));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post("/api/predict", async (req, res) => {
  try {
    const data = await proxyML("/api/predict", {
      method: "POST",
      body: JSON.stringify(req.body),
    });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get("/api/simulations", async (_req, res) => {
  try {
    if (isMongoConnected()) {
      const items = await Simulation.find().sort({ createdAt: -1 }).limit(20);
      return res.json({ simulations: items });
    }
    const store = readLocalStore();
    return res.json({ simulations: store.simulations.slice(0, 20) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/simulations", async (req, res) => {
  try {
    const payload = {
      name: req.body.name || `Budget $${req.body.monthly_budget} Plan`,
      monthly_budget: req.body.monthly_budget,
      offer_cost: req.body.offer_cost,
      gross_margin: req.body.gross_margin,
      exclude_sleeping_dogs: req.body.exclude_sleeping_dogs ?? true,
      uplift_net_profit: req.body.uplift_net_profit,
      uplift_roi_pct: req.body.uplift_roi_pct,
      propensity_net_profit: req.body.propensity_net_profit,
      n_targeted: req.body.n_targeted,
    };

    if (isMongoConnected()) {
      const doc = await Simulation.create(payload);
      return res.status(201).json({ simulation: doc });
    }
    const store = readLocalStore();
    const doc = { _id: Date.now().toString(), ...payload, createdAt: new Date().toISOString() };
    store.simulations.unshift(doc);
    writeLocalStore(store);
    return res.status(201).json({ simulation: doc });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get("/api/chat/:sessionId", async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (isMongoConnected()) {
      const session = await ChatSession.findOne({ sessionId });
      return res.json({ messages: session?.messages || [] });
    }
    const store = readLocalStore();
    return res.json({ messages: store.chats[sessionId] || [] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { sessionId = "default", message } = req.body;
    const mlRes = await proxyML("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message }),
    });

    const userMsg = { role: "user", content: message, createdAt: new Date().toISOString() };
    const assistantMsg = {
      role: "assistant",
      content: mlRes.reply,
      tool_used: mlRes.tool_used,
      structured_data: mlRes.structured_data,
      createdAt: new Date().toISOString(),
    };

    if (isMongoConnected()) {
      await ChatSession.findOneAndUpdate(
        { sessionId },
        { $push: { messages: { $each: [userMsg, assistantMsg] } } },
        { upsert: true, new: true }
      );
    } else {
      const store = readLocalStore();
      if (!store.chats[sessionId]) store.chats[sessionId] = [];
      store.chats[sessionId].push(userMsg, assistantMsg);
      writeLocalStore(store);
    }

    res.json(assistantMsg);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

if (!process.env.VERCEL) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Express gateway running on http://127.0.0.1:${PORT}`);
    });
  });
}

export default app;
