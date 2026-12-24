import { Router } from "express";
import { clientsController } from "./clients.controller";
import { authenticate, authorize } from "../../middleware/auth";
import { uploadAttachmentMiddleware } from "../../middleware/uploadAttachment";

const router = Router();
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE', 'VENDEDOR']));

router.get("/", clientsController.getClients);
router.post("/", clientsController.createClient);
router.get("/:id", clientsController.getClientById);
router.put("/:id", clientsController.updateClient);
router.delete("/:id", clientsController.deleteClient);

router.post("/:id/worksites", clientsController.createWorksite);
router.post("/:id/contacts", clientsController.createContact);

router.post("/:id/attachments", uploadAttachmentMiddleware.single("file"), clientsController.uploadAttachment);
router.get("/:id/attachments", clientsController.getAttachments);
router.delete("/attachments/:attachmentId", clientsController.deleteAttachment);
router.delete("/:id/attachments/:attachmentId", clientsController.deleteAttachment);

export default router;
