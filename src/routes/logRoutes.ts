import { Router } from "express";
import { bulkUpload, getLogs, getFacets, getStats } from "../controllers/logController";

const router = Router();

router.post("/bulk", bulkUpload);
router.get("/facets", getFacets);
router.get("/stats", getStats);
router.get("/", getLogs);

export default router;
