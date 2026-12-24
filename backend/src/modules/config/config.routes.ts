import { Router } from "express";
import { configController } from "./config.controller";
import { auditMiddleware } from "../../middleware/audit";
import { cacheRoute, invalidateRoute } from "../../middleware/cache";
import { authenticate, authorize } from "../../middleware/auth";

const router = Router();
router.use(authenticate);

// Helpers para RBAC
const viewRoles = authorize(['ADMIN', 'GERENTE']);
const editRoles = authorize(['ADMIN']);

// Glass Prices
router.get("/glass-prices", viewRoles, cacheRoute('config:glass_prices', 3600), configController.getGlassPrices);
router.post("/glass-prices", editRoles, invalidateRoute('config:glass_prices'), configController.createGlassPrice);
router.put("/glass-prices/:id", editRoles, invalidateRoute('config:glass_prices'), auditMiddleware('glass-prices', 'glass_prices'), configController.updateGlassPrice);
router.delete("/glass-prices/:id", editRoles, invalidateRoute('config:glass_prices'), auditMiddleware('glass-prices', 'glass_prices'), configController.deleteGlassPrice);

// Accessories
router.get("/accessories", viewRoles, cacheRoute('config:accessories', 3600), configController.getAccessories);
router.post("/accessories", editRoles, invalidateRoute('config:accessories'), configController.createAccessory);
router.put("/accessories/:id", editRoles, invalidateRoute('config:accessories'), auditMiddleware('accessories', 'accessories'), configController.updateAccessory);
router.delete("/accessories/:id", editRoles, invalidateRoute('config:accessories'), auditMiddleware('accessories', 'accessories'), configController.deleteAccessory);

// Labor Prices
router.get("/labor-prices", viewRoles, cacheRoute('config:labor_prices', 3600), configController.getLaborPrices);
router.post("/labor-prices", editRoles, invalidateRoute('config:labor_prices'), configController.createLaborPrice);
router.put("/labor-prices/:id", editRoles, invalidateRoute('config:labor_prices'), auditMiddleware('labor-prices', 'labor_prices'), configController.updateLaborPrice);
router.delete("/labor-prices/:id", editRoles, invalidateRoute('config:labor_prices'), auditMiddleware('labor-prices', 'labor_prices'), configController.deleteLaborPrice);

// Product Templates
router.get("/templates", viewRoles, cacheRoute('config:templates', 3600), configController.getTemplates);
router.post("/templates", editRoles, invalidateRoute('config:templates'), configController.createTemplate);
router.put("/templates/:id", editRoles, invalidateRoute('config:templates'), auditMiddleware('templates', 'product_templates'), configController.updateTemplate);
router.delete("/templates/:id", editRoles, invalidateRoute('config:templates'), auditMiddleware('templates', 'product_templates'), configController.deleteTemplate);

// Company & Parameters
router.get("/company", viewRoles, configController.getCompany);
router.put("/company", editRoles, configController.updateCompany);

router.get("/parameters", viewRoles, configController.getParameters);
router.put("/parameters", editRoles, configController.updateParameters);

// Budget Examples (Exemplos de Sucesso)
router.get("/examples", configController.getBudgetExamples);
router.get("/examples/:id", configController.getBudgetExampleById);
router.post("/examples", configController.createBudgetExample);
router.delete("/examples/:id", configController.deleteBudgetExample);

export default router;
