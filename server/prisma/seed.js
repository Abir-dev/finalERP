"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
/**
 * Generate a deterministic UUID v4-formatted string from a key so seeding is idempotent.
 */
function demoUuid(key) {
    const hash = crypto_1.default.createHash('sha256').update(`finalerp-demo:${key}`).digest('hex');
    return [
        hash.slice(0, 8),
        hash.slice(8, 12),
        '4' + hash.slice(13, 16),
        ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0') + hash.slice(18, 20),
        hash.slice(20, 32),
    ].join('-');
}
function daysAgo(days) {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}
function daysFromNow(days) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
const DEMO_PASSWORD = 'Demo@1234';
function main() {
    return __awaiter(this, void 0, void 0, function* () {
        const isReset = process.argv.includes('--reset');
        console.log(`\n🚀 Starting massive ConstructFlow ERP demo seed${isReset ? ' (RESET mode)' : ''}...\n`);
        const passwordHash = yield bcryptjs_1.default.hash(DEMO_PASSWORD, 10);
        // ---------------------------------------------------------------------------
        // 1. DEMO USERS (Every Role)
        // ---------------------------------------------------------------------------
        const userSpecs = [
            { key: 'user-admin', name: 'Arjun Mehta (Admin)', email: 'admin@constructflow.demo', role: 'admin', status: 'active' },
            { key: 'user-md', name: 'Vikramaditya Roy (MD)', email: 'md@constructflow.demo', role: 'md', status: 'active' },
            { key: 'user-client-mgr', name: 'Ananya Sen (Client Manager)', email: 'clientmanager@constructflow.demo', role: 'client_manager', status: 'active' },
            { key: 'user-store', name: 'Ramesh Nair (Store Manager)', email: 'store@constructflow.demo', role: 'store', status: 'active' },
            { key: 'user-accounts', name: 'Priya Iyer (Accounts Head)', email: 'accounts@constructflow.demo', role: 'accounts', status: 'active' },
            { key: 'user-project', name: 'Siddharth Verma (Site & Project Lead)', email: 'site@constructflow.demo', role: 'project', status: 'active' },
            { key: 'user-project-2', name: 'Karan Malhotra (Site Engineer)', email: 'site2@constructflow.demo', role: 'project', status: 'active' },
            { key: 'user-warehouse', name: 'Devendra Kulkarni (Central Warehouse)', email: 'warehouse@constructflow.demo', role: 'warehouse', status: 'active' },
            { key: 'user-tender', name: 'Neha Sharma (Tender Lead)', email: 'tender@constructflow.demo', role: 'tender', status: 'active' },
            { key: 'user-hr', name: 'Meera Kapoor (HR Manager)', email: 'hr@constructflow.demo', role: 'hr', status: 'active' },
            { key: 'user-client', name: 'Rajesh Gupta (Client Portal)', email: 'client@constructflow.demo', role: 'client', status: 'active' },
        ];
        const users = {};
        for (const spec of userSpecs) {
            const existing = yield prisma.user.findUnique({ where: { email: spec.email } });
            if (existing) {
                const updated = yield prisma.user.update({
                    where: { id: existing.id },
                    data: { name: spec.name, role: spec.role, status: spec.status, lastLogin: daysAgo(0) },
                });
                users[spec.key] = updated;
            }
            else {
                const created = yield prisma.user.create({
                    data: {
                        id: demoUuid(spec.key),
                        name: spec.name,
                        email: spec.email,
                        role: spec.role,
                        password: passwordHash,
                        status: spec.status,
                        lastLogin: daysAgo(0),
                    },
                });
                users[spec.key] = created;
            }
        }
        const demoUserIds = Object.values(users).map((u) => u.id);
        if (isReset) {
            console.log('🧹 Cleaning previous seeded demo records...');
            yield prisma.notification.deleteMany({ where: { to: { in: demoUserIds } } });
            yield prisma.message.deleteMany({ where: { from: { in: demoUserIds } } });
            yield prisma.document.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.event.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.issueReport.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.dailyProgressReport.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.weeklyProgressReport.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.clientBill.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.materialIndane.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.materialTransfer.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.materialRequest.deleteMany({ where: { requestedBy: { in: demoUserIds } } });
            yield prisma.purchaseOrder.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.scheduleMaintenance.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.storeStaff.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.vehicle.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.warehouse.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.inventory.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.payment.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.invoice.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.tax.deleteMany({ where: { userId: { in: demoUserIds } } });
            yield prisma.design.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.tender.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.project.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.vendor.deleteMany({ where: { createdBy: { in: demoUserIds } } });
            yield prisma.client.deleteMany({ where: { createdById: { in: demoUserIds } } });
            yield prisma.employee.deleteMany({
                where: { id: { in: Array.from({ length: 18 }, (_, i) => demoUuid(`emp-${i + 1}`)) } },
            });
            yield prisma.equipmentMaintenance.deleteMany({
                where: { id: { in: Array.from({ length: 8 }, (_, i) => demoUuid(`eq-maint-${i + 1}`)) } },
            });
            yield prisma.laborLog.deleteMany({
                where: { id: { in: Array.from({ length: 12 }, (_, i) => demoUuid(`labor-${i + 1}`)) } },
            });
            yield prisma.budgetAdjustment.deleteMany({
                where: { id: { in: Array.from({ length: 8 }, (_, i) => demoUuid(`budget-adj-${i + 1}`)) } },
            });
        }
        // Skip if already seeded and not --reset
        const existingProjects = yield prisma.project.count({
            where: { id: demoUuid('project-1') },
        });
        if (existingProjects > 0 && !isReset) {
            console.log('✅ Demo dataset is already present in the database.');
            console.log('   Run with `--reset` (`npm run seed:reset`) to wipe and re-create demo records.');
            printSummary(users);
            return;
        }
        // ---------------------------------------------------------------------------
        // 2. CLIENTS (8)
        // ---------------------------------------------------------------------------
        const clientSpecs = [
            { name: 'Kolkata Metro Rail Corp', contactNo: '+91 98301 11201', address: 'Metro Bhavan, Park Street, Kolkata', email: 'projects@kmrc.example.com', owner: 'user-client-mgr' },
            { name: 'Apex Infra Developers Ltd', contactNo: '+91 98301 22402', address: 'Sector V, Salt Lake, Kolkata', email: 'billing@apexinfra.example.com', owner: 'user-client-mgr' },
            { name: 'Greenfield Smart City Pvt Ltd', contactNo: '+91 98301 33603', address: 'New Town Action Area II, Kolkata', email: 'procurement@greenfield.example.com', owner: 'user-admin' },
            { name: 'Horizon Commercial Parks', contactNo: '+91 98301 44804', address: 'EM Bypass, Anandapur, Kolkata', email: 'ops@horizonparks.example.com', owner: 'user-project' },
            { name: 'Eastern Expressway Authority', contactNo: '+91 98301 55905', address: 'NH-16 Corridor, Howrah', email: 'tenders@easternexpress.example.com', owner: 'user-tender' },
            { name: 'BlueWave Logistics Hub', contactNo: '+91 98301 66106', address: 'Dankuni Industrial Park, Hooghly', email: 'infra@bluewave.example.com', owner: 'user-client' },
            { name: 'Silverline Housing Consortium', contactNo: '+91 98301 77207', address: 'Rajarhat Main Road, Kolkata', email: 'eng@silverline.example.com', owner: 'user-client-mgr' },
            { name: 'Surya Power & Steel Ltd', contactNo: '+91 98301 88308', address: 'Durgapur Industrial Estate, WB', email: 'civil@suryapower.example.com', owner: 'user-admin' },
        ];
        const clients = yield Promise.all(clientSpecs.map((c, i) => prisma.client.create({
            data: {
                id: demoUuid(`client-${i + 1}`),
                name: c.name,
                contactNo: c.contactNo,
                address: c.address,
                email: c.email,
                createdById: users[c.owner].id,
            },
        })));
        console.log(`✓ Created ${clients.length} clients`);
        // ---------------------------------------------------------------------------
        // 3. VENDORS (12)
        // ---------------------------------------------------------------------------
        const vendorSpecs = [
            { name: 'Ultratech Cement Distributors', category: 'Cement & Concrete', city: 'Kolkata', state: 'West Bengal', gstin: '19AAACU1234A1Z5', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'sales@ultratech-dist.example.com', mobile: '+91 98000 10001' },
            { name: 'Tata Tiscon Steel Hub', category: 'TMT & Structural Steel', city: 'Jamshedpur', state: 'Jharkhand', gstin: '20AAACT5678B1Z2', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'orders@tatatiscon.example.com', mobile: '+91 98000 10002' },
            { name: 'Jindal Pipes & Scaffolding', category: 'Scaffolding & Pipes', city: 'Howrah', state: 'West Bengal', gstin: '19AAACJ9012C1Z9', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'dispatch@jindalpipes.example.com', mobile: '+91 98000 10003' },
            { name: 'Larsen Heavy Machinery Rentals', category: 'Heavy Equipment', city: 'Kolkata', state: 'West Bengal', gstin: '19AAACL3456D1Z1', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'rentals@larsenmachinery.example.com', mobile: '+91 98000 10004' },
            { name: 'Bengal Ready-Mix Concrete', category: 'RMC & Aggregates', city: 'Rajarhat', state: 'West Bengal', gstin: '19AAACB7890E1Z4', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.PARTNERSHIP, email: 'rmc@bengalconcrete.example.com', mobile: '+91 98000 10005' },
            { name: 'Shakti Electricals & Cables', category: 'Electrical Systems', city: 'Kolkata', state: 'West Bengal', gstin: '19AAACS2345F1Z7', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'supply@shaktielectricals.example.com', mobile: '+91 98000 10006' },
            { name: 'Apex Plumbing & Sanitaryware', category: 'Plumbing & Fittings', city: 'Siliguri', state: 'West Bengal', gstin: '19AAACA6789G1Z3', gstCategory: client_1.GstCategory.COMPOSITION, vendorType: client_1.VendorType.PROPRIETORSHIP, email: 'desk@apexplumbing.example.com', mobile: '+91 98000 10007' },
            { name: 'SafeGear Industrial PPE', category: 'Safety Gear', city: 'Kolkata', state: 'West Bengal', gstin: '19AAACZ1111H1Z8', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'ppe@safegear.example.com', mobile: '+91 98000 10008' },
            { name: 'Precision Formwork Systems', category: 'Formwork & Shuttering', city: 'Pune', state: 'Maharashtra', gstin: '27AAACP2222J1Z6', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'formwork@precision.example.com', mobile: '+91 98000 10009' },
            { name: 'Metro Crane & Hoist Services', category: 'Cranes & Hoists', city: 'Haldia', state: 'West Bengal', gstin: '19AAACM3333K1Z0', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.COMPANY, email: 'cranes@metrohoist.example.com', mobile: '+91 98000 10010' },
            { name: 'Metro Paints & Finishes', category: 'Paints & Waterproofing', city: 'Kolkata', state: 'West Bengal', gstin: '19AAACP4444L1Z2', gstCategory: client_1.GstCategory.REGISTERED, vendorType: client_1.VendorType.PARTNERSHIP, email: 'coatings@metropaints.example.com', mobile: '+91 98000 10011' },
            { name: 'National Hardware & Fasteners', category: 'Hardware & Tools', city: 'Howrah', state: 'West Bengal', gstin: '19AAACN5555M1Z4', gstCategory: client_1.GstCategory.UNREGISTERED, vendorType: client_1.VendorType.INDIVIDUAL, email: 'sales@nationalhardware.example.com', mobile: '+91 98000 10012' },
        ];
        const vendors = yield Promise.all(vendorSpecs.map((v, i) => prisma.vendor.create({
            data: {
                id: demoUuid(`vendor-${i + 1}`),
                name: v.name,
                category: v.category,
                city: v.city,
                state: v.state,
                location: `${v.city}, ${v.state}`,
                gstin: v.gstin,
                gstCategory: v.gstCategory,
                vendorType: v.vendorType,
                email: v.email,
                mobile: v.mobile,
                contact: v.mobile,
                addressLine1: `Plot ${12 + i}, Industrial Hub`,
                address: `Plot ${12 + i}, Industrial Hub, ${v.city}, ${v.state}`,
                postalCode: `7000${10 + i}`,
                paymentTerms: i % 2 === 0 ? 'Net 30 Days' : '50% Advance, 50% on Delivery',
                createdBy: users[i % 2 === 0 ? 'user-accounts' : 'user-project'].id,
            },
        })));
        console.log(`✓ Created ${vendors.length} vendors`);
        // ---------------------------------------------------------------------------
        // 4. PROJECTS (8), MILESTONES (32), NON-BILLABLES (16), BOQs (10), TASKS (24)
        // ---------------------------------------------------------------------------
        const projectSpecs = [
            { name: 'Metro Elevated Viaduct Phase II', location: 'New Garia - Airport Corridor, Kolkata', budget: 48500000, totalSpend: 29400000, type: client_1.ProjectType.INFRASTRUCTURE, contract: client_1.ContractType.UNIT_PRICE, duration: 24, owner: 'user-project', manager: 'user-project' },
            { name: 'Apex IT Tower & Business Plaza', location: 'Sector V, Salt Lake, Kolkata', budget: 36000000, totalSpend: 21500000, type: client_1.ProjectType.COMMERCIAL, contract: client_1.ContractType.FIXED_PRICE, duration: 18, owner: 'user-project', manager: 'user-project-2' },
            { name: 'Greenfield Residential Enclave (4 Towers)', location: 'New Town Action Area II, Kolkata', budget: 52000000, totalSpend: 34200000, type: client_1.ProjectType.RESIDENTIAL, contract: client_1.ContractType.COST_PLUS, duration: 30, owner: 'user-admin', manager: 'user-project' },
            { name: 'Horizon Grade-A Commercial Mall', location: 'EM Bypass, Anandapur, Kolkata', budget: 41000000, totalSpend: 18900000, type: client_1.ProjectType.COMMERCIAL, contract: client_1.ContractType.FIXED_PRICE, duration: 20, owner: 'user-project-2', manager: 'user-project-2' },
            { name: 'NH-16 Flyover & Interchange Expansion', location: 'Kona Expressway, Howrah', budget: 64000000, totalSpend: 41800000, type: client_1.ProjectType.INFRASTRUCTURE, contract: client_1.ContractType.UNIT_PRICE, duration: 28, owner: 'user-admin', manager: 'user-project' },
            { name: 'BlueWave Cold-Chain Logistics Park', location: 'Dankuni, Hooghly', budget: 24500000, totalSpend: 14200000, type: client_1.ProjectType.INDUSTRIAL, contract: client_1.ContractType.TIME_AND_MATERIALS, duration: 14, owner: 'user-project', manager: 'user-project' },
            { name: 'Silverline Luxury Sky Villas', location: 'Rajarhat Main Road, Kolkata', budget: 29800000, totalSpend: 25100000, type: client_1.ProjectType.RESIDENTIAL, contract: client_1.ContractType.FIXED_PRICE, duration: 22, owner: 'user-client-mgr', manager: 'user-project-2' },
            { name: 'Surya Captive Power Substation Civil Works', location: 'Durgapur, West Bengal', budget: 19500000, totalSpend: 11200000, type: client_1.ProjectType.INDUSTRIAL, contract: client_1.ContractType.COST_PLUS, duration: 12, owner: 'user-project-2', manager: 'user-project' },
        ];
        const projects = yield Promise.all(projectSpecs.map((p, i) => prisma.project.create({
            data: {
                id: demoUuid(`project-${i + 1}`),
                name: p.name,
                clientId: clients[i].id,
                startDate: daysAgo(180 - i * 15),
                endDate: daysFromNow(180 + i * 30),
                deadline: daysFromNow(175 + i * 30),
                location: p.location,
                budget: p.budget,
                totalSpend: p.totalSpend,
                estimatedCost: Math.round(p.budget * 0.92),
                estimatedDuration: p.duration,
                projectType: p.type,
                contractType: p.contract,
                description: `Turnkey civil, structural, and MEP execution for ${p.name} located at ${p.location}.`,
                structuralConsultant: 'M.N. Dastur & Structural Associates',
                architecturalConsultants: 'Studio Bengal Architects Pvt Ltd',
                defaultCostCenter: `CC-${100 + i}`,
                managerId: users[p.manager].id,
                createdById: users[p.owner].id,
                members: {
                    connect: [
                        { id: users['user-project'].id },
                        { id: users['user-project-2'].id },
                        { id: users['user-store'].id },
                    ],
                },
            },
        })));
        console.log(`✓ Created ${projects.length} projects`);
        const milestoneNames = ['Site Mobilization & Piling', 'Substructure & Foundation', 'Superstructure Frame', 'MEP & Facade Commissioning'];
        let milestoneCount = 0;
        for (let i = 0; i < projects.length; i++) {
            for (let m = 0; m < milestoneNames.length; m++) {
                yield prisma.projectMilestone.create({
                    data: {
                        id: demoUuid(`milestone-${i + 1}-${m + 1}`),
                        projectId: projects[i].id,
                        name: milestoneNames[m],
                        startDate: daysAgo(150 - m * 40),
                        endDate: m < 2 ? daysAgo(110 - m * 40) : daysFromNow(30 + m * 45),
                    },
                });
                milestoneCount++;
            }
        }
        let nonBillableCount = 0;
        const nonBillableTemplates = ['Site Security & Barricading', 'Temporary Power & DG Diesel', 'Soil Lab Testing Charges', 'Debris Disposal & Dewatering'];
        for (let i = 0; i < projects.length; i++) {
            for (let nb = 0; nb < 2; nb++) {
                yield prisma.nonBillable.create({
                    data: {
                        id: demoUuid(`nb-${i + 1}-${nb + 1}`),
                        projectId: projects[i].id,
                        name: nonBillableTemplates[(i + nb) % nonBillableTemplates.length],
                        amount: 45000 + (i + 1) * 12500 + nb * 8000,
                        description: `Monthly site overhead for ${projects[i].name}`,
                        createdBy: users['user-project'].id,
                    },
                });
                nonBillableCount++;
            }
        }
        const boqTemplates = [client_1.BOQTemplate.CIVIL_WORKS, client_1.BOQTemplate.MEP_WORKS, client_1.BOQTemplate.FINISHING_WORKS, client_1.BOQTemplate.INFRASTRUCTURE_WORKS, client_1.BOQTemplate.LANDSCAPING_WORKS];
        const workPackages = [client_1.WorkPackage.FOUNDATION_WORKS, client_1.WorkPackage.STRUCTURAL_WORKS, client_1.WorkPackage.FINISHING_WORKS, client_1.WorkPackage.EXTERNAL_WORKS, client_1.WorkPackage.MEP_INSTALLATIONS];
        for (let i = 0; i < 10; i++) {
            const proj = projects[i % projects.length];
            yield prisma.bOQ.create({
                data: {
                    id: demoUuid(`boq-${i + 1}`),
                    projectId: proj.id,
                    template: boqTemplates[i % boqTemplates.length],
                    workPackage: workPackages[i % workPackages.length],
                    names: `${proj.name.split(' ')[0]} - BOQ Package #${i + 1}`,
                    description: `Detailed Bill of Quantities for ${workPackages[i % workPackages.length]}`,
                    unitSystem: client_1.UnitSystem.METRIC,
                    currency: client_1.Currency.INR,
                    rateDatabase: 'CPWD DSR 2024 + Market Index',
                    analysisMethod: 'Standard Unit Rate Analysis',
                    contingency: 5.0,
                    overhead: 10.0,
                    profitMargin: 12.5,
                    createdById: users[i % 2 === 0 ? 'user-tender' : 'user-project'].id,
                },
            });
        }
        const taskStatuses = [client_1.TaskStatus.pending, client_1.TaskStatus.in_progress, client_1.TaskStatus.completed];
        const taskTitles = [
            'Pour M35 RCC Pile Cap Grid A-1 to A-8',
            'Complete Shuttering & Acrospan Staging Level 4',
            'Inspect TMT Fe550D Reinforcement Steel Bar Bending',
            'Commission Tower Crane Boom & Limit Switch Check',
            'Waterproofing & Hydrostatic Test on Basement Slab',
            'MEP Conduit & Fire Sprinkler Header Installation',
            'Cast Slab Concrete Using SP-2000 Boom Pump',
            'External Facade Glazing Anchor Bolt Verification',
        ];
        const assignees = ['user-project', 'user-project-2', 'user-store', 'user-warehouse'];
        for (let i = 0; i < 24; i++) {
            const proj = projects[i % projects.length];
            const status = taskStatuses[i % taskStatuses.length];
            yield prisma.task.create({
                data: {
                    id: demoUuid(`task-${i + 1}`),
                    projectId: proj.id,
                    name: `${taskTitles[i % taskTitles.length]} (${proj.name.split(' ')[0]})`,
                    description: `Field execution task on ${proj.name}. Verify QA/QC checklist and safety permit before sign-off.`,
                    assignedToId: users[assignees[i % assignees.length]].id,
                    createdById: users[i % 2 === 0 ? 'user-project' : 'user-admin'].id,
                    startDate: daysAgo(20 - (i % 10)),
                    dueDate: status === client_1.TaskStatus.completed ? daysAgo(2) : daysFromNow(3 + (i % 14)),
                    status,
                },
            });
        }
        console.log(`✓ Created ${milestoneCount} milestones, ${nonBillableCount} non-billables, 10 BOQs, and 24 tasks`);
        // ---------------------------------------------------------------------------
        // 5. DESIGNS / DRAWINGS (12)
        // ---------------------------------------------------------------------------
        const designStatuses = [client_1.DesignStatus.UNDER_REVIEW, client_1.DesignStatus.APPROVED, client_1.DesignStatus.REJECTED];
        const designNames = [
            'Foundation Pile Layout & Section Rev-3',
            'Typical Floor Structural Framing Plan',
            'Basement Retaining Wall & Waterproofing Detail',
            'HV Substation Earthing & Cable Trench Layout',
            'Facade Elevation & Curtain Wall Glazing Sheet',
            'MEP HVAC Ducting & Chiller Piping Isometric',
            'Bridge Pier Cap Reinforcement Bar Schedule',
            'Fire Escape Staircase & Pressurization Shaft',
            'Site Drainage, STP & Rainwater Harvesting Plan',
            'Roof Truss Steel Connection Shop Drawing',
            'Typical Villa Architectural Floor Plan Rev-2',
            'Parking Ramp Gradient & Traffic Flow Plan',
        ];
        for (let i = 0; i < designNames.length; i++) {
            const proj = projects[i % projects.length];
            yield prisma.design.create({
                data: {
                    id: demoUuid(`design-${i + 1}`),
                    name: designNames[i],
                    clientId: proj.clientId,
                    projectId: proj.id,
                    status: designStatuses[i % designStatuses.length],
                    createdById: users[i % 2 === 0 ? 'user-project' : 'user-client-mgr'].id,
                    files: [`https://example.com/drawings/${demoUuid(`dwg-${i + 1}`)}.pdf`],
                    images: ['/placeholder.svg'],
                },
            });
        }
        console.log(`✓ Created ${designNames.length} designs`);
        // ---------------------------------------------------------------------------
        // 6. INVENTORY / SITESTOCK (30 items) & WAREHOUSE / CENTRAL STORE (24 items)
        // ---------------------------------------------------------------------------
        const inventoryCatalog = [
            { code: 'INV-001', itemName: client_1.Item.ACROSPAN, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 420, max: 600, safety: 100, cost: 1450, type: client_1.InventoryType.NEW },
            { code: 'INV-002', itemName: client_1.Item.ACROGAN, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 35, max: 400, safety: 80, cost: 1250, type: client_1.InventoryType.OLD }, // low stock
            { code: 'INV-003', itemName: client_1.Item.THREE_THREE_TELE_PROP, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 540, max: 800, safety: 120, cost: 980, type: client_1.InventoryType.NEW },
            { code: 'INV-004', itemName: client_1.Item.TWO_MTR_VERTICAL, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 680, max: 1000, safety: 150, cost: 720, type: client_1.InventoryType.NEW },
            { code: 'INV-005', itemName: client_1.Item.FIFTEEN_HUNDRED_MM_HORIZONTAL, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 45, max: 500, safety: 100, cost: 520, type: client_1.InventoryType.OLD }, // low stock
            { code: 'INV-006', itemName: client_1.Item.TWENTY_FEET_MS_PIPE, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 310, max: 500, safety: 80, cost: 1100, type: client_1.InventoryType.NEW },
            { code: 'INV-007', itemName: client_1.Item.SHUTTERINING_PLATE, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 890, max: 1200, safety: 200, cost: 860, type: client_1.InventoryType.NEW },
            { code: 'INV-008', itemName: client_1.Item.BASE_JACK, category: client_1.InventoryCategory.HARDWARE_AND_FASTENERS, unit: client_1.Unit.PIECE, qty: 40, max: 600, safety: 120, cost: 340, type: client_1.InventoryType.NEW }, // low stock
            { code: 'INV-009', itemName: client_1.Item.U_HEAD_JACK, category: client_1.InventoryCategory.HARDWARE_AND_FASTENERS, unit: client_1.Unit.PIECE, qty: 460, max: 600, safety: 100, cost: 380, type: client_1.InventoryType.NEW },
            { code: 'INV-010', itemName: client_1.Item.CLAMP_40X40_FIXED, category: client_1.InventoryCategory.HARDWARE_AND_FASTENERS, unit: client_1.Unit.PIECE, qty: 1250, max: 2000, safety: 300, cost: 115, type: client_1.InventoryType.NEW },
            { code: 'INV-011', itemName: client_1.Item.SIKANJA_1000MM, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 260, max: 400, safety: 60, cost: 450, type: client_1.InventoryType.OLD },
            { code: 'INV-012', itemName: client_1.Item.SAFTEY_NET, category: client_1.InventoryCategory.SAFETY_EQUIPMENT, unit: client_1.Unit.ROLL, qty: 18, max: 100, safety: 25, cost: 3200, type: client_1.InventoryType.NEW }, // low stock
            { code: 'INV-013', itemName: client_1.Item.FIRE_EXTINGULS, category: client_1.InventoryCategory.SAFETY_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 64, max: 100, safety: 20, cost: 1850, type: client_1.InventoryType.NEW },
            { code: 'INV-014', itemName: client_1.Item.ELECTRIC_VIBRATOR, category: client_1.InventoryCategory.TOOLS_AND_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 22, max: 40, safety: 8, cost: 14500, type: client_1.InventoryType.NEW },
            { code: 'INV-015', itemName: client_1.Item.STEEL_BENDING_MACHINE, category: client_1.InventoryCategory.TOOLS_AND_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 6, max: 15, safety: 4, cost: 85000, type: client_1.InventoryType.OLD },
            { code: 'INV-016', itemName: client_1.Item.DRILL_MACHINE, category: client_1.InventoryCategory.TOOLS_AND_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 32, max: 50, safety: 10, cost: 6400, type: client_1.InventoryType.NEW },
            { code: 'INV-017', itemName: client_1.Item.TWO_HUNDRED_W_LED_LIGHT, category: client_1.InventoryCategory.ELECTRICAL_COMPONENTS, unit: client_1.Unit.PIECE, qty: 95, max: 150, safety: 30, cost: 2200, type: client_1.InventoryType.NEW },
            { code: 'INV-018', itemName: client_1.Item.ONE_THOUSAND_LTR_WATER_TANK, category: client_1.InventoryCategory.PLUMBING_MATERIALS, unit: client_1.Unit.PIECE, qty: 14, max: 30, safety: 5, cost: 6800, type: client_1.InventoryType.NEW },
            { code: 'INV-019', itemName: client_1.Item.PVC_PIPE_10_MM, category: client_1.InventoryCategory.PLUMBING_MATERIALS, unit: client_1.Unit.PIECE, qty: 340, max: 500, safety: 75, cost: 290, type: client_1.InventoryType.NEW },
            { code: 'INV-020', itemName: client_1.Item.FIVE_HP_ELECTRIC_DEWATERING_PUMP, category: client_1.InventoryCategory.TOOLS_AND_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 4, max: 16, safety: 5, cost: 34000, type: client_1.InventoryType.OLD }, // low stock
            { code: 'INV-021', itemName: client_1.Item.CEMENT, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.TONNE, qty: 140, max: 250, safety: 40, cost: 7200, type: client_1.InventoryType.NEW },
            { code: 'INV-022', itemName: client_1.Item.STEEL, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.TONNE, qty: 85, max: 160, safety: 30, cost: 62500, type: client_1.InventoryType.NEW },
            { code: 'INV-023', itemName: client_1.Item.SAND, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.CUBIC_FEET, qty: 3200, max: 6000, safety: 1000, cost: 58, type: client_1.InventoryType.NEW },
            { code: 'INV-024', itemName: client_1.Item.AGGREGATE, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.CUBIC_FEET, qty: 2800, max: 5000, safety: 800, cost: 65, type: client_1.InventoryType.NEW },
            { code: 'INV-025', itemName: client_1.Item.BRICKS, category: client_1.InventoryCategory.CONSTRUCTION_MATERIALS, unit: client_1.Unit.PIECE, qty: 24000, max: 50000, safety: 8000, cost: 11, type: client_1.InventoryType.NEW },
            { code: 'INV-026', itemName: client_1.Item.PAINT, category: client_1.InventoryCategory.FINISHING_MATERIALS, unit: client_1.Unit.LITRE, qty: 420, max: 800, safety: 150, cost: 310, type: client_1.InventoryType.NEW },
            { code: 'INV-027', itemName: client_1.Item.WOOD, category: client_1.InventoryCategory.FINISHING_MATERIALS, unit: client_1.Unit.CUBIC_FEET, qty: 190, max: 400, safety: 60, cost: 1350, type: client_1.InventoryType.OLD },
            { code: 'INV-028', itemName: client_1.Item.GLASS, category: client_1.InventoryCategory.FINISHING_MATERIALS, unit: client_1.Unit.SQUARE_FEET, qty: 850, max: 1500, safety: 250, cost: 220, type: client_1.InventoryType.NEW },
            { code: 'INV-029', itemName: client_1.Item.ELECTRICAL, category: client_1.InventoryCategory.ELECTRICAL_COMPONENTS, unit: client_1.Unit.BOX, qty: 28, max: 120, safety: 35, cost: 4500, type: client_1.InventoryType.NEW }, // low stock
            { code: 'INV-030', itemName: client_1.Item.DG_125_KVA, category: client_1.InventoryCategory.HVAC_EQUIPMENT, unit: client_1.Unit.PIECE, qty: 3, max: 6, safety: 2, cost: 720000, type: client_1.InventoryType.OLD },
        ];
        const invOwners = ['user-store', 'user-project', 'user-admin', 'user-warehouse'];
        const inventoryItems = yield Promise.all(inventoryCatalog.map((item, i) => {
            const primaryVendor = vendors[i % vendors.length];
            const secondaryVendor = vendors[(i + 3) % vendors.length];
            return prisma.inventory.create({
                data: {
                    id: demoUuid(`inv-${i + 1}`),
                    itemCode: item.code,
                    itemName: item.itemName,
                    category: item.category,
                    quantity: item.qty,
                    type: item.type,
                    unit: item.unit,
                    maximumStock: item.max,
                    safetyStock: item.safety,
                    primarySupplierName: primaryVendor.name,
                    vendorId: primaryVendor.id,
                    secondarySupplierName: secondaryVendor.name,
                    secondaryVendorId: secondaryVendor.id,
                    unitCost: item.cost,
                    projectId: projects[i % projects.length].id,
                    createdById: users[invOwners[i % invOwners.length]].id,
                },
            });
        }));
        console.log(`✓ Created ${inventoryItems.length} inventory items`);
        const warehouseLocations = ['Kolkata Central Yard', 'Howrah Depot', 'Rajarhat Staging Hub', 'Haldia Dock Store'];
        const warehouseItems = yield Promise.all(inventoryCatalog.slice(0, 24).map((item, i) => prisma.warehouse.create({
            data: {
                id: demoUuid(`wh-${i + 1}`),
                itemName: item.itemName,
                category: item.category,
                quantity: i % 5 === 0 ? Math.max(5, Math.floor(item.safety * 0.6)) : item.qty * 2,
                unit: item.unit,
                type: item.type,
                location: warehouseLocations[i % warehouseLocations.length],
                maximumStock: item.max * 2,
                safetyStock: item.safety,
                unitCost: item.cost,
                itemQuality: i % 7 === 0 ? client_1.ItemQuality.BAD : client_1.ItemQuality.GOOD,
                createdById: users[i % 2 === 0 ? 'user-warehouse' : 'user-store'].id,
            },
        })));
        console.log(`✓ Created ${warehouseItems.length} warehouse items`);
        // ---------------------------------------------------------------------------
        // 7. MATERIAL REQUESTS (16), TRANSFERS (12), MATERIAL INDANES (10)
        // ---------------------------------------------------------------------------
        const reqStatuses = [
            client_1.MaterialRequestStatus.PENDING,
            client_1.MaterialRequestStatus.IN_PROGRESS,
            client_1.MaterialRequestStatus.COMPLETED,
            client_1.MaterialRequestStatus.REJECTED,
        ];
        const materialRequests = [];
        for (let i = 0; i < 16; i++) {
            const status = reqStatuses[i % reqStatuses.length];
            const req = yield prisma.materialRequest.create({
                data: {
                    id: demoUuid(`mreq-${i + 1}`),
                    requestNumber: `MR-2026-${String(1001 + i)}`,
                    transactionDate: daysAgo(25 - i),
                    purpose: i % 2 === 0 ? client_1.MaterialRequestPurpose.HO_PURCHASE : client_1.MaterialRequestPurpose.SITE_PURCHASE,
                    priceList: 'Standard Buying',
                    targetWarehouse: warehouseLocations[i % warehouseLocations.length],
                    terms: 'Deliver with MTC and weighbridge slip',
                    moreInfo: `Urgent material requirement for ${projects[i % projects.length].name}`,
                    status,
                    submittedAt: daysAgo(25 - i),
                    approvedAt: status === client_1.MaterialRequestStatus.IN_PROGRESS || status === client_1.MaterialRequestStatus.COMPLETED ? daysAgo(20 - i) : null,
                    approvedBy: status === client_1.MaterialRequestStatus.PENDING ? null : users['user-store'].id,
                    rejectionReason: status === client_1.MaterialRequestStatus.REJECTED ? 'Duplicate indent; already covered under PO-2026-102' : null,
                    requestedBy: users[i % 2 === 0 ? 'user-project' : 'user-project-2'].id,
                    projectId: projects[i % projects.length].id,
                    inventoryItemId: inventoryItems[i % inventoryItems.length].id,
                    items: {
                        create: [0, 1, 2].map((k) => {
                            const cat = inventoryCatalog[(i + k) % inventoryCatalog.length];
                            const qty = 25 + (k + 1) * 15;
                            return {
                                id: demoUuid(`mreq-item-${i + 1}-${k + 1}`),
                                hsnCode: `7308${10 + k}`,
                                itemName: cat.itemName,
                                requiredBy: daysFromNow(5 + k * 3).toISOString().split('T')[0],
                                quantity: qty,
                                rate: cat.cost,
                                value: qty * cat.cost,
                                targetWarehouse: warehouseLocations[i % warehouseLocations.length],
                                uom: cat.unit,
                            };
                        }),
                    },
                },
            });
            materialRequests.push(req);
        }
        console.log(`✓ Created ${materialRequests.length} material requests`);
        const transferStatuses = [client_1.TransferStatus.PENDING, client_1.TransferStatus.IN_TRANSIT, client_1.TransferStatus.DELIVERED, client_1.TransferStatus.CANCELLED];
        const transferPriorities = [client_1.TransferPriority.LOW, client_1.TransferPriority.NORMAL, client_1.TransferPriority.HIGH, client_1.TransferPriority.URGENT];
        for (let i = 0; i < 12; i++) {
            const tStatus = transferStatuses[i % transferStatuses.length];
            yield prisma.materialTransfer.create({
                data: {
                    id: demoUuid(`mtransfer-${i + 1}`),
                    transferID: `MT-2026-${String(201 + i)}`,
                    fromLocation: warehouseLocations[i % warehouseLocations.length],
                    toLocation: projects[i % projects.length].location || 'Site Yard',
                    fromProjectId: users['user-store'].id,
                    toProjectId: users['user-project'].id,
                    fromProject: 'Central Warehouse',
                    toProject: projects[i % projects.length].name,
                    requestedDate: daysAgo(15 - i),
                    status: tStatus,
                    approvalStatus: tStatus === client_1.TransferStatus.DELIVERED ? 'APPROVED' : tStatus === client_1.TransferStatus.CANCELLED ? 'REJECTED' : 'PENDING',
                    driverName: ['Suresh Yadav', 'Manoj Tiwari', 'Bikash Das', 'Raju Mondal'][i % 4],
                    etaMinutes: 45 + i * 10,
                    inventoryType: i % 2 === 0 ? client_1.InventoryType.NEW : client_1.InventoryType.OLD,
                    gstIn: '19AAACR9988K1Z5',
                    state: 'West Bengal',
                    stateCode: '19',
                    vehicleNumber: `WB-02-AB-${4100 + i}`,
                    vehicleName: ['Tata Prima 2825', 'Ashok Leyland 1618', 'Eicher Pro 3015'][i % 3],
                    approvedById: tStatus === client_1.TransferStatus.PENDING ? null : users['user-store'].id,
                    createdById: users[i % 2 === 0 ? 'user-store' : 'user-project'].id,
                    priority: transferPriorities[i % transferPriorities.length],
                    items: {
                        create: [0, 1].map((k) => {
                            const inv = inventoryItems[(i * 2 + k) % inventoryItems.length];
                            return {
                                id: demoUuid(`mt-item-${i + 1}-${k + 1}`),
                                hsnCode: `730840`,
                                itemCode: inv.itemCode,
                                itemName: inv.itemName,
                                type: inv.type,
                                inventoryId: inv.id,
                                description: `${inv.itemCode} - ${inv.itemName}`,
                                quantity: 20 + k * 15,
                                unit: inv.unit,
                                notes: 'Checked & sealed before dispatch',
                            };
                        }),
                    },
                },
            });
        }
        console.log('✓ Created 12 material transfers');
        const indaneStatuses = ['PENDING', 'APPROVED', 'REJECTED'];
        for (let i = 0; i < 10; i++) {
            yield prisma.materialIndane.create({
                data: {
                    id: demoUuid(`indane-${i + 1}`),
                    orderSlipNo: `IND-2026-${String(301 + i)}`,
                    site: projects[i % projects.length].name,
                    date: daysAgo(20 - i * 2),
                    storeKeeperName: 'Ramesh Nair',
                    projectManagerName: 'Siddharth Verma',
                    status: indaneStatuses[i % indaneStatuses.length],
                    createdById: users[i % 2 === 0 ? 'user-project' : 'user-store'].id,
                    items: {
                        create: [0, 1, 2].map((k) => {
                            const reqQty = 50 + k * 25;
                            const recQty = i % 3 === 1 ? reqQty : Math.floor(reqQty * 0.6);
                            return {
                                id: demoUuid(`indane-item-${i + 1}-${k + 1}`),
                                slNo: k + 1,
                                dateOfOrder: daysAgo(20 - i * 2),
                                materialDescription: ['OPC 53 Grade Cement Bags', 'TMT Fe550D 16mm Rebar', 'River Sand Washed', '20mm Crushed Stone Aggregate'][(i + k) % 4],
                                unit: ['Bags', 'MT', 'Cu.Ft', 'Cu.Ft'][(i + k) % 4],
                                requiredQty: reqQty,
                                receivedQty: recQty,
                                balance: reqQty - recQty,
                                deliveryDate: daysFromNow(3 + k),
                                remarks: 'Required for continuous concreting schedule',
                            };
                        }),
                    },
                },
            });
        }
        console.log('✓ Created 10 material indanes');
        // ---------------------------------------------------------------------------
        // 8. PURCHASE ORDERS (10) & GRNs (8)
        // ---------------------------------------------------------------------------
        const purchaseOrders = [];
        for (let i = 0; i < 10; i++) {
            const vendor = vendors[i % vendors.length];
            const subtotal = 250000 + i * 75000;
            const taxTotal = Math.round(subtotal * 0.18);
            const grandTotal = subtotal + taxTotal;
            const po = yield prisma.purchaseOrder.create({
                data: {
                    id: demoUuid(`po-${i + 1}`),
                    poNumber: `PO-2026-${String(101 + i)}`,
                    date: daysAgo(30 - i * 2),
                    requiredBy: daysFromNow(7 + i * 2),
                    setTargetWarehouse: warehouseLocations[i % warehouseLocations.length],
                    vendorAddress: vendor.address || 'Kolkata, WB',
                    vendorContact: vendor.mobile || '+91 98000 00000',
                    shippingAddress: projects[i % projects.length].location || 'Site Address',
                    dispatchAddress: warehouseLocations[i % warehouseLocations.length],
                    companyBillingAddress: 'South City Business Park, 770 Anandapur, Kolkata 700107',
                    placeOfSupply: 'West Bengal (19)',
                    paymentTermsTemplate: 'Net 30 Days',
                    terms: 'Standard quality & delivery penalty clauses apply.',
                    totalQuantity: 150 + i * 20,
                    total: subtotal,
                    grandTotal,
                    roundingAdjustment: 0,
                    roundedTotal: grandTotal,
                    advancePaid: i % 2 === 0 ? Math.round(grandTotal * 0.25) : 0,
                    taxesAndChargesTotal: taxTotal,
                    userId: users[i % 2 === 0 ? 'user-accounts' : 'user-admin'].id,
                    vendorId: vendor.id,
                    items: {
                        create: [0, 1].map((k) => {
                            const qty = 75 + k * 25;
                            const rate = Math.round(subtotal / 2 / qty);
                            return {
                                id: demoUuid(`po-item-${i + 1}-${k + 1}`),
                                itemCode: inventoryCatalog[(i + k) % inventoryCatalog.length].code,
                                description: `${inventoryCatalog[(i + k) % inventoryCatalog.length].itemName} supply`,
                                requiredBy: daysFromNow(7 + i * 2),
                                quantity: qty,
                                uom: inventoryCatalog[(i + k) % inventoryCatalog.length].unit,
                                rate,
                                amount: qty * rate,
                            };
                        }),
                    },
                    taxesAndCharges: {
                        create: [
                            {
                                id: demoUuid(`po-tax-${i + 1}`),
                                serialNo: 1,
                                type: client_1.TaxType.GST,
                                accountHead: 'Input CGST/SGST @ 18%',
                                taxRate: 18,
                                amount: subtotal,
                                total: taxTotal,
                            },
                        ],
                    },
                    paymentSchedule: {
                        create: [
                            {
                                id: demoUuid(`po-payterm-${i + 1}-1`),
                                paymentTerm: 'Advance 25%',
                                description: 'On PO Acceptance',
                                dueDate: daysAgo(25 - i * 2),
                                invoicePortion: 25,
                                paymentAmount: Math.round(grandTotal * 0.25),
                            },
                            {
                                id: demoUuid(`po-payterm-${i + 1}-2`),
                                paymentTerm: 'Balance 75%',
                                description: '30 Days after GRN',
                                dueDate: daysFromNow(15 + i * 2),
                                invoicePortion: 75,
                                paymentAmount: Math.round(grandTotal * 0.75),
                            },
                        ],
                    },
                },
            });
            purchaseOrders.push(po);
        }
        for (let i = 0; i < 8; i++) {
            yield prisma.gRN.create({
                data: {
                    id: demoUuid(`grn-${i + 1}`),
                    poId: purchaseOrders[i].id,
                    receivedDate: daysAgo(18 - i * 2),
                    items: JSON.stringify([{ itemCode: inventoryCatalog[i].code, receivedQty: 75, acceptedQty: 74 }]),
                    receivedBy: 'Ramesh Nair',
                    remarks: 'Material inspected and unloaded at site store.',
                },
            });
        }
        console.log(`✓ Created ${purchaseOrders.length} purchase orders and 8 GRNs`);
        // ---------------------------------------------------------------------------
        // 9. TENDERS (10), REQUIREMENTS (30), BIDS (18)
        // ---------------------------------------------------------------------------
        const tenderStatuses = [client_1.TenderStatus.ACTIVE, client_1.TenderStatus.SUBMITTED, client_1.TenderStatus.REJECTED];
        const projectCats = [client_1.ProjectCategory.INFRASTRUCTURE, client_1.ProjectCategory.COMMERCIAL, client_1.ProjectCategory.RESIDENTIAL, client_1.ProjectCategory.INDUSTRIAL];
        const prioLevels = [client_1.PriorityLevel.HIGH, client_1.PriorityLevel.MEDIUM, client_1.PriorityLevel.LOW];
        const tenders = [];
        for (let i = 0; i < 10; i++) {
            const proj = projects[i % projects.length];
            const tender = yield prisma.tender.create({
                data: {
                    id: demoUuid(`tender-${i + 1}`),
                    tenderNumber: `TND-2026-${String(501 + i)}`,
                    submissionDate: daysFromNow(10 + i * 5),
                    projectId: proj.id,
                    clientId: proj.clientId,
                    location: proj.location || 'Kolkata',
                    projectDuration: 12 + (i % 18),
                    projectCategory: projectCats[i % projectCats.length],
                    priorityLevel: prioLevels[i % prioLevels.length],
                    scopeOfWork: `Complete civil, piling, structural steel, and MEP works for ${proj.name}.`,
                    specialRequirements: 'ISO 9001 compliance, 5% bank guarantee, and green building certification.',
                    status: tenderStatuses[i % tenderStatuses.length],
                    createdById: users[i % 2 === 0 ? 'user-tender' : 'user-client-mgr'].id,
                    requirements: {
                        create: [0, 1, 2].map((k) => ({
                            id: demoUuid(`treq-${i + 1}-${k + 1}`),
                            description: ['M35 Ready Mix Concrete Supply', 'Reinforcement Steel Fabrication', 'Structural Steel Erection'][k],
                            quantity: 500 + k * 250,
                            unit: [client_1.Unit.CUBIC_METRE, client_1.Unit.TONNE, client_1.Unit.TONNE][k],
                            estimatedCost: 1500000 + k * 850000,
                        })),
                    },
                },
            });
            tenders.push(tender);
            for (let b = 0; b < 2; b++) {
                if (i * 2 + b >= 18)
                    break;
                yield prisma.bid.create({
                    data: {
                        id: demoUuid(`bid-${i + 1}-${b + 1}`),
                        tenderId: tender.id,
                        vendorId: vendors[(i + b) % vendors.length].id,
                        amount: 12500000 + i * 1500000 + b * 450000,
                        status: b === 0 ? 'submitted' : 'under_evaluation',
                        userId: users['user-tender'].id,
                    },
                });
            }
        }
        console.log(`✓ Created ${tenders.length} tenders with requirements & bids`);
        // ---------------------------------------------------------------------------
        // 10. TAXES (4), INVOICES (14), PAYMENTS (12), CLIENT BILLS (10)
        // ---------------------------------------------------------------------------
        const taxTemplates = yield Promise.all([
            prisma.tax.create({ data: { id: demoUuid('tax-1'), title: 'GST 18% Standard Works', company: 'ConstructFlow Infra', taxCategory: 'Output GST', userId: users['user-accounts'].id } }),
            prisma.tax.create({ data: { id: demoUuid('tax-2'), title: 'GST 12% Govt Infrastructure', company: 'ConstructFlow Infra', taxCategory: 'Output GST', userId: users['user-accounts'].id } }),
            prisma.tax.create({ data: { id: demoUuid('tax-3'), title: 'TDS 2% Subcontractor Sec 194C', company: 'ConstructFlow Infra', taxCategory: 'TDS', userId: users['user-accounts'].id } }),
            prisma.tax.create({ data: { id: demoUuid('tax-4'), title: 'TCS 1% Scrap & Material Sale', company: 'ConstructFlow Infra', taxCategory: 'TCS', userId: users['user-accounts'].id } }),
        ]);
        const invoiceStatuses = [client_1.InvoiceStatus.PAID, client_1.InvoiceStatus.SENT, client_1.InvoiceStatus.OVERDUE, client_1.InvoiceStatus.DRAFT];
        const invoiceTypes = [client_1.InvoiceType.STANDARD, client_1.InvoiceType.PROFORMA, client_1.InvoiceType.STANDARD, client_1.InvoiceType.DEBIT_NOTE];
        const invoices = [];
        for (let i = 0; i < 14; i++) {
            const proj = projects[i % projects.length];
            const subtotal = 1200000 + i * 350000;
            const retention = Math.round(subtotal * 0.05);
            const baseAfter = subtotal - retention;
            const taxAmt = Math.round(baseAfter * 0.18);
            const total = baseAfter + taxAmt;
            const status = invoiceStatuses[i % invoiceStatuses.length];
            const inv = yield prisma.invoice.create({
                data: {
                    id: demoUuid(`invoice-${i + 1}`),
                    userId: users[i % 2 === 0 ? 'user-accounts' : 'user-client-mgr'].id,
                    projectId: proj.id,
                    clientId: proj.clientId,
                    invoiceNumber: `INV-2026-${String(2001 + i)}`,
                    date: daysAgo(45 - i * 3),
                    dueDate: status === client_1.InvoiceStatus.OVERDUE ? daysAgo(10) : daysFromNow(15 + i * 2),
                    status,
                    type: invoiceTypes[i % invoiceTypes.length],
                    applyGst: true,
                    applyRetention: true,
                    subtotal,
                    retentionAmount: retention,
                    baseAfterRetention: baseAfter,
                    taxAmount: taxAmt,
                    total,
                    workCompletedPercent: Math.min(100, 20 + i * 6),
                    termsAndConditions: 'Payment within 30 days via RTGS/NEFT.',
                    internalNotes: `RA Bill cycle #${i + 1} for ${proj.name}`,
                    items: {
                        create: [0, 1].map((k) => {
                            const qty = 100 + k * 50;
                            const rate = Math.round(subtotal / 2 / qty);
                            return {
                                id: demoUuid(`inv-item-${i + 1}-${k + 1}`),
                                serialNumber: String(k + 1),
                                description: k === 0 ? 'RCC Superstructure Concrete & Formwork' : 'Reinforcement Steel Cutting, Bending & Fixing',
                                item: k === 0 ? 'RCC Works' : 'Steel Works',
                                unit: k === 0 ? client_1.Unit.CUBIC_METRE : client_1.Unit.TONNE,
                                quantity: qty,
                                rate,
                                amount: qty * rate,
                            };
                        }),
                    },
                },
            });
            invoices.push(inv);
        }
        for (let i = 0; i < 12; i++) {
            const inv = invoices[i];
            const amt = Math.round(inv.total * (i % 3 === 0 ? 1 : 0.6));
            const taxAmt = Math.round(amt * 0.02);
            yield prisma.payment.create({
                data: {
                    id: demoUuid(`payment-${i + 1}`),
                    userId: users['user-accounts'].id,
                    paymentType: i % 4 === 3 ? client_1.PaymentType.PAY : client_1.PaymentType.RECEIVE,
                    postingDate: daysAgo(28 - i * 2),
                    modeOfPayment: ['RTGS', 'NEFT', 'Cheque', 'Wire Transfer'][i % 4],
                    partyType: i % 4 === 3 ? client_1.PartyType.VENDOR : client_1.PartyType.CUSTOMER,
                    party: i % 4 === 3 ? vendors[i % vendors.length].id : clients[i % clients.length].id,
                    partyName: i % 4 === 3 ? vendors[i % vendors.length].name : clients[i % clients.length].name,
                    accountPaidTo: 'HDFC Corporate Escrow A/C - 8821',
                    amount: amt - taxAmt,
                    total: amt,
                    companyAddress: 'Anandapur, Kolkata 700107',
                    customerAddress: 'Kolkata, WB',
                    placeOfSupply: 'West Bengal',
                    projectId: inv.projectId,
                    costCenter: `CC-${100 + (i % projects.length)}`,
                    invoiceId: inv.id,
                    taxes: {
                        create: [
                            {
                                id: demoUuid(`pay-tax-${i + 1}`),
                                serialNo: 1,
                                taxId: taxTemplates[2].id,
                                type: client_1.TaxType.TDS,
                                accountHead: 'TDS Receivable @ 2%',
                                taxRate: 2,
                                amount: amt,
                                total: taxAmt,
                            },
                        ],
                    },
                },
            });
        }
        const cbStatuses = ['DRAFT', 'APPROVED', 'REJECTED'];
        for (let i = 0; i < 10; i++) {
            const proj = projects[i % projects.length];
            const totalAmount = 950000 + i * 210000;
            const tdsAmount = Math.round(totalAmount * 0.02);
            const netBillAmount = totalAmount - tdsAmount;
            yield prisma.clientBill.create({
                data: {
                    id: demoUuid(`cbill-${i + 1}`),
                    invoiceNo: `CB-2026-${String(401 + i)}`,
                    invoiceDate: daysAgo(20 - i * 2),
                    workOrderNo: `WO-2026-${10 + i}`,
                    workOrderDate: daysAgo(90),
                    raBillNo: `RA-${String(i + 1).padStart(2, '0')}`,
                    reverseCharges: false,
                    billingPartyName: clients[i % clients.length].name,
                    billingPartyAddress: clients[i % clients.length].address,
                    billingPartyGSTIN: '19AAACK1234A1Z9',
                    billingPartyState: 'West Bengal',
                    billingPartyStateCode: '19',
                    providerName: 'ConstructFlow Infra Projects Pvt Ltd',
                    providerAddress: 'South City Business Park, Kolkata',
                    providerGSTIN: '19AAACC9876B1Z1',
                    providerState: 'West Bengal',
                    providerStateCode: '19',
                    projectName: proj.name,
                    projectLocation: proj.location,
                    contractorName: 'Bengal Civil Engineering Co.',
                    contractorVillage: 'Sonarpur',
                    contractorDistrict: 'South 24 Parganas',
                    contractorPAN: 'AAACB4321D',
                    totalAmount,
                    tdsPercentage: 2.0,
                    tdsAmount,
                    netBillAmount,
                    debitAdjustValue: 0,
                    bankName: 'State Bank of India',
                    bankBranch: 'Park Street',
                    accountNo: '309912345678',
                    ifscCode: 'SBIN0001234',
                    createdById: users[i % 2 === 0 ? 'user-accounts' : 'user-project'].id,
                    status: cbStatuses[i % cbStatuses.length],
                    categories: {
                        create: [
                            {
                                id: demoUuid(`cbcat-${i + 1}-1`),
                                categoryCode: `CAT-A-${i + 1}`,
                                categoryName: 'Substructure & Piling Works',
                                tower: 'Tower A',
                                sequence: 1,
                                lineItems: {
                                    create: [
                                        {
                                            id: demoUuid(`cbli-${i + 1}-1`),
                                            slNo: 1,
                                            description: 'Bored Cast-in-situ RCC Piles 600mm Dia',
                                            sacHsnCode: '995411',
                                            unit: 'RMT',
                                            unitRate: 2450,
                                            previousQuantity: 120,
                                            presentQuantity: 180,
                                            cumulativeQuantity: 300,
                                            previousAmount: 294000,
                                            presentAmount: 441000,
                                            cumulativeAmount: 735000,
                                        },
                                    ],
                                },
                            },
                            {
                                id: demoUuid(`cbcat-${i + 1}-2`),
                                categoryCode: `CAT-B-${i + 1}`,
                                categoryName: 'Superstructure RCC & Masonry',
                                tower: 'Tower B',
                                sequence: 2,
                                lineItems: {
                                    create: [
                                        {
                                            id: demoUuid(`cbli-${i + 1}-2`),
                                            slNo: 1,
                                            description: 'M30 Ready Mix Concrete Pouring',
                                            sacHsnCode: '995412',
                                            unit: 'CUM',
                                            unitRate: 6200,
                                            previousQuantity: 80,
                                            presentQuantity: totalAmount > 1500000 ? 120 : 82,
                                            cumulativeQuantity: 162,
                                            previousAmount: 496000,
                                            presentAmount: totalAmount - 441000,
                                            cumulativeAmount: totalAmount,
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
            });
        }
        console.log(`✓ Created ${invoices.length} invoices, 12 payments, 4 tax templates, and 10 client bills`);
        // ---------------------------------------------------------------------------
        // 11. HR: EMPLOYEES (18) & SALARIES (18)
        // ---------------------------------------------------------------------------
        const employeeSpecs = [
            { name: 'Subrata Chatterjee', position: 'Senior Project Engineer', department: 'Civil Engineering' },
            { name: 'Ritwik Bhattacharya', position: 'Site Supervisor', department: 'Site Operations' },
            { name: 'Anirban Ghosh', position: 'Structural QA/QC Lead', department: 'Quality Assurance' },
            { name: 'Sandeep Mishra', position: 'HSE Safety Officer', department: 'Safety & Compliance' },
            { name: 'Pallavi Dasgupta', position: 'Quantity Surveyor', department: 'Billing & Estimation' },
            { name: 'Tapan Mondal', position: 'Tower Crane Operator', department: 'Heavy Equipment' },
            { name: 'Suman Dey', position: 'Store Keeper', department: 'Inventory & Stores' },
            { name: 'Rina Sengupta', position: 'Accounts Executive', department: 'Finance & Accounts' },
            { name: 'Biplab Sarkar', position: 'MEP Coordinator', department: 'MEP Services' },
            { name: 'Koushik Banerjee', position: 'Planning & Primavera Engg', department: 'Project Planning' },
            { name: 'Deepak Shaw', position: 'Batching Plant Operator', department: 'Plant & Machinery' },
            { name: 'Nandini Roy', position: 'HR Generalist', department: 'Human Resources' },
            { name: 'Alok Kumar Singh', position: 'Senior Foreman', department: 'Site Operations' },
            { name: 'Pradip Halder', position: 'Land Surveyor', department: 'Surveying' },
            { name: 'Shreya Mukherjee', position: 'Junior Architect', department: 'Design Studio' },
            { name: 'Harish Tiwari', position: 'Procurement Officer', department: 'Procurement' },
            { name: 'Goutam Paul', position: 'Electrical Technician', department: 'MEP Services' },
            { name: 'Sanjay Mahato', position: 'Warehouse Supervisor', department: 'Central Warehouse' },
        ];
        for (let i = 0; i < employeeSpecs.length; i++) {
            const basic = 24000 + i * 3500;
            const da = Math.round(basic * 0.2);
            const hra = Math.round(basic * 0.25);
            const conveyance = 2500;
            const allowance = 3000;
            const medicalAllowance = 1500;
            const earningsTotal = basic + da + hra + conveyance + allowance + medicalAllowance;
            const pf = Math.round(basic * 0.12);
            const esi = basic < 28000 ? Math.round(earningsTotal * 0.0075) : 0;
            const profTax = 200;
            const tds = earningsTotal > 50000 ? Math.round((earningsTotal - 50000) * 0.1) : 0;
            const deductionsTotal = pf + esi + profTax + tds;
            const netSalary = earningsTotal - deductionsTotal;
            const emp = yield prisma.employee.create({
                data: {
                    id: demoUuid(`emp-${i + 1}`),
                    name: employeeSpecs[i].name,
                    position: employeeSpecs[i].position,
                    department: employeeSpecs[i].department,
                    joinedAt: daysAgo(365 + i * 45),
                },
            });
            const earnings = yield prisma.employeeSalaryEarnings.create({
                data: {
                    id: demoUuid(`earn-${i + 1}`),
                    basic,
                    da,
                    hra,
                    conveyance,
                    allowance,
                    medicalAllowance,
                    others: 0,
                    total: earningsTotal,
                },
            });
            const deductions = yield prisma.employeeSalaryDeductions.create({
                data: {
                    id: demoUuid(`ded-${i + 1}`),
                    tds,
                    esi,
                    pf,
                    leave: 0,
                    profTax,
                    labourWelfare: 0,
                    others: 0,
                    total: deductionsTotal,
                },
            });
            yield prisma.employeeSalary.create({
                data: {
                    id: demoUuid(`sal-${i + 1}`),
                    employeeId: emp.id,
                    netSalary,
                    paymentDate: daysAgo(5),
                    remarks: 'Monthly salary disbursed via NEFT',
                    earningsId: earnings.id,
                    deductionsId: deductions.id,
                },
            });
        }
        console.log(`✓ Created ${employeeSpecs.length} employees with salary records`);
        // ---------------------------------------------------------------------------
        // 12. VEHICLES (10), MOVEMENTS (20), MAINTENANCE (12), SCHEDULE MAINTENANCE (10), STORE STAFF (12)
        // ---------------------------------------------------------------------------
        const vehicleSpecs = [
            { name: 'Tata Prima 2825 Tippers #1', type: 'Tipper Truck', reg: 'WB-02-AK-4511', site: 'Metro Elevated Viaduct Phase II', driver: 'Suresh Yadav' },
            { name: 'Schwing Stetter Transit Mixer #1', type: 'Concrete Mixer', reg: 'WB-11-C-8921', site: 'Apex IT Tower & Business Plaza', driver: 'Ramesh Mondal' },
            { name: 'JCB 3DX Backhoe Loader', type: 'Excavator', reg: 'WB-06-H-3310', site: 'Greenfield Residential Enclave', driver: 'Bikash Das' },
            { name: 'Ashok Leyland 1618 Flatbed', type: 'Flatbed Carrier', reg: 'WB-23-D-7745', site: 'Kolkata Central Yard', driver: 'Manoj Tiwari' },
            { name: 'ACE 15XW Hydra Crane', type: 'Mobile Crane', reg: 'WB-04-M-2090', site: 'NH-16 Flyover Expansion', driver: 'Kailash Prasad' },
            { name: 'Eicher Pro 3015 Logistics', type: 'Cargo Truck', reg: 'WB-19-B-6612', site: 'BlueWave Logistics Hub', driver: 'Dipankar Roy' },
            { name: 'CAT 320D Hydraulic Excavator', type: 'Heavy Excavator', reg: 'WB-25-G-1190', site: 'NH-16 Flyover Expansion', driver: 'Harishankar Jha' },
            { name: 'Mahindra Blazo Water Tanker', type: 'Water Tanker', reg: 'WB-02-T-9834', site: 'Silverline Luxury Sky Villas', driver: 'Raju Biswas' },
            { name: 'Schwing SP-2000 Concrete Pump', type: 'Boom Pump', reg: 'WB-11-P-5501', site: 'Greenfield Residential Enclave', driver: 'Tarun Maity' },
            { name: 'Tata Ace Gold Utility Van', type: 'Light Utility', reg: 'WB-08-L-4018', site: 'Surya Captive Power Substation', driver: 'Nirmal Sen' },
        ];
        const vehicleStatuses = [client_1.VehicleStatus.ACTIVE, client_1.VehicleStatus.ACTIVE, client_1.VehicleStatus.IDLE, client_1.VehicleStatus.MAINTENANCE];
        for (let i = 0; i < vehicleSpecs.length; i++) {
            const v = vehicleSpecs[i];
            const vehicle = yield prisma.vehicle.create({
                data: {
                    id: demoUuid(`vehicle-${i + 1}`),
                    vehicleName: v.name,
                    vehicleType: v.type,
                    registrationNumber: v.reg,
                    assignedSite: v.site,
                    licensePlate: v.reg,
                    driverName: v.driver,
                    length: 7.5 + (i % 4),
                    width: 2.5,
                    height: 3.2,
                    weight: 12000 + i * 1500,
                    createdById: users[i % 2 === 0 ? 'user-store' : 'user-admin'].id,
                },
            });
            for (let m = 0; m < 2; m++) {
                yield prisma.vehicleMovement.create({
                    data: {
                        id: demoUuid(`vmove-${i + 1}-${m + 1}`),
                        vehicleId: vehicle.id,
                        from: warehouseLocations[(i + m) % warehouseLocations.length],
                        to: v.site,
                        date: daysAgo(12 - m * 5),
                    },
                });
            }
            yield prisma.maintenance.create({
                data: {
                    id: demoUuid(`vmaint-${i + 1}`),
                    vehicleId: vehicle.id,
                    lastServiced: daysAgo(35 - i * 2),
                    nextDue: i % 4 === 3 ? daysFromNow(2) : daysFromNow(20 + i * 5),
                    status: vehicleStatuses[i % vehicleStatuses.length],
                },
            });
        }
        const maintTypes = [client_1.MaintenanceType.PREVENTIVE, client_1.MaintenanceType.CORRECTIVE, client_1.MaintenanceType.INSPECTION, client_1.MaintenanceType.CALIBRATION];
        const maintPrios = [client_1.MaintenancePriority.LOW, client_1.MaintenancePriority.MEDIUM, client_1.MaintenancePriority.HIGH, client_1.MaintenancePriority.CRITICAL];
        for (let i = 0; i < 10; i++) {
            yield prisma.scheduleMaintenance.create({
                data: {
                    id: demoUuid(`sched-maint-${i + 1}`),
                    equipmentName: ['Tower Crane TC-5013', 'Concrete Batching Plant 30 Cum', 'DG Set 125 KVA', 'Bar Bending Machine #4', 'SP-2000 Concrete Pump'][i % 5],
                    maintenanceType: maintTypes[i % maintTypes.length],
                    scheduledDate: daysFromNow(i * 3 - 2),
                    Priority: maintPrios[i % maintPrios.length],
                    technicianName: ['Ashok Das', 'Vikram Verma', 'Prakash Rao'][i % 3],
                    estimatedTime: 2 + (i % 5),
                    description: 'Scheduled hydraulic pressure, wire rope, and electrical safety inspection.',
                    additionalNotes: 'Keep spare filter kit ready.',
                    createdById: users[i % 2 === 0 ? 'user-store' : 'user-project'].id,
                },
            });
        }
        const staffPositions = [
            client_1.StaffPosition.STORE_MANAGER, client_1.StaffPosition.ASSISTANT_MANAGER, client_1.StaffPosition.INVENTORY_CLERK,
            client_1.StaffPosition.LOGISTICS_COORDINATOR, client_1.StaffPosition.WAREHOUSE_STAFF, client_1.StaffPosition.MATERIAL_SPECIALIST,
            client_1.StaffPosition.INVENTORY_ANALYST, client_1.StaffPosition.QUALITY_INSPECTOR,
        ];
        const staffShifts = [client_1.StaffShift.MORNING, client_1.StaffShift.DAY, client_1.StaffShift.EVENING, client_1.StaffShift.FLEXIBLE];
        for (let i = 0; i < 12; i++) {
            yield prisma.storeStaff.create({
                data: {
                    id: demoUuid(`staff-${i + 1}`),
                    fullName: ['Ramesh Nair', 'Suman Dey', 'Debashis Roy', 'Arijit Saha', 'Mithun Das', 'Tapas Paul', 'Pankaj Sinha', 'Rakesh Mondal', 'Sujoy Ghosh', 'Bibek Jana', 'Kamal Maiti', 'Sourav Sen'][i],
                    email: `store.staff${i + 1}@constructflow.demo`,
                    contactNumber: `+91 98310 500${String(10 + i)}`,
                    emergencyContact: `+91 98310 600${String(10 + i)}`,
                    address: `Sector ${i + 1}, Salt Lake / Howrah, WB`,
                    position: staffPositions[i % staffPositions.length],
                    experienceYears: 2 + (i % 10),
                    availabilityStatus: i % 4 === 0 ? client_1.StaffStatus.CONTRACT : client_1.StaffStatus.FULL_TIME,
                    shiftTiming: staffShifts[i % staffShifts.length],
                    joiningDate: daysAgo(400 - i * 25),
                    status: i % 3 === 0 ? client_1.StaffActiveStatus.OFF_DUTY : client_1.StaffActiveStatus.ON_DUTY,
                    certifications: 'ISO Material Handling & Fire Safety',
                    areaOfSpecialization: ['Steel & Rebar', 'Formwork & Scaffolding', 'MEP & Electrical', 'Heavy Tools'][i % 4],
                    notes: 'Assigned to active project dispatch gate.',
                    createdById: users[i % 2 === 0 ? 'user-store' : 'user-admin'].id,
                },
            });
        }
        console.log('✓ Created 10 vehicles, 20 movements, 10 maintenances, 10 scheduled maintenances, and 12 store staff');
        // ---------------------------------------------------------------------------
        // 13. SITE OPS: ISSUE REPORTS (14), DPRs (10), WPRs (8), MISC LOGS
        // ---------------------------------------------------------------------------
        const issueTypes = [client_1.IssueType.LABOR_SHORTAGE, client_1.IssueType.MACHINERY_DEFECT, client_1.IssueType.QUALITY_ISSUE, client_1.IssueType.SAFETY_CONCERN, client_1.IssueType.MATERIAL_DELAY];
        const issuePrios = [client_1.IssuePriority.LOW, client_1.IssuePriority.MEDIUM, client_1.IssuePriority.HIGH, client_1.IssuePriority.CRITICAL];
        const issueStatuses = [client_1.IssueStatus.OPEN, client_1.IssueStatus.IN_PROGRESS, client_1.IssueStatus.RESOLVED];
        const issueTitles = [
            'Hydraulic Oil Leak on Tower Crane Slewing Motor',
            'Shortage of Certified Bar Benders at Grid B',
            'Cube Crushing Strength Variance in Batch #42',
            'Missing Perimeter Guardrails on 6th Floor Slab',
            'Delay in OPC 53 Cement Tanker Arrival from Durgapur',
            'Dewatering Pump Tripping During Monsoon Surge',
            'Formwork Alignment Offset on Pier P-14',
        ];
        for (let i = 0; i < 14; i++) {
            const status = issueStatuses[i % issueStatuses.length];
            yield prisma.issueReport.create({
                data: {
                    id: demoUuid(`issue-${i + 1}`),
                    title: `${issueTitles[i % issueTitles.length]} #${i + 1}`,
                    type: issueTypes[i % issueTypes.length],
                    priority: issuePrios[i % issuePrios.length],
                    status,
                    reportedBy: 'Siddharth Verma',
                    reportedAt: daysAgo(14 - i),
                    assignedToId: users[i % 2 === 0 ? 'user-project-2' : 'user-store'].id,
                    description: 'Site inspection flagged immediate corrective action needed to prevent schedule slippage.',
                    location: projects[i % projects.length].location || 'Site Zone A',
                    estimatedResolutionTime: 6 + (i % 12),
                    actualResolutionTime: status === client_1.IssueStatus.RESOLVED ? 5.5 : null,
                    startResolutionAt: status !== client_1.IssueStatus.OPEN ? daysAgo(10 - (i % 5)) : null,
                    markedResolvedAt: status === client_1.IssueStatus.RESOLVED ? daysAgo(2) : null,
                    isStartResolution: status !== client_1.IssueStatus.OPEN,
                    isMarkedResolved: status === client_1.IssueStatus.RESOLVED,
                    createdById: users[i % 2 === 0 ? 'user-project' : 'user-admin'].id,
                },
            });
        }
        for (let i = 0; i < 10; i++) {
            const proj = projects[i % projects.length];
            yield prisma.dailyProgressReport.create({
                data: {
                    id: demoUuid(`dpr-${i + 1}`),
                    dprNo: `DPR-2026-${String(701 + i)}`,
                    date: daysAgo(10 - i),
                    projectName: proj.name,
                    developer: clients[i % clients.length].name,
                    contractor: 'ConstructFlow Infra Projects Pvt Ltd',
                    pmc: 'TCE Consulting Engineers',
                    weatherCondition: i % 4 === 0 ? 'Light Rain' : 'Clear & Sunny',
                    majorHindrances: i % 3 === 0 ? 'Morning traffic restriction delayed RMC transit mixer by 45 mins' : 'None',
                    actionTaken: 'Extended evening shift by 2 hours with floodlights',
                    userId: users[i % 2 === 0 ? 'user-project' : 'user-project-2'].id,
                    workItems: {
                        create: [
                            {
                                id: demoUuid(`dpr-wi-${i + 1}-1`),
                                slNo: 1,
                                category: 'Sub Structure Work',
                                description: 'PCC & Pile Cap Concrete Casting',
                                unit: 'CUM',
                                boqQuantity: 500,
                                alreadyExecuted: 220 + i * 15,
                                todaysProgram: 35,
                                yesterdayAchievement: 32,
                                cumulativeQuantity: 252 + i * 15,
                                balanceQuantity: 248 - i * 15,
                                remarks: 'Cube samples collected for 7 & 28 day testing',
                            },
                            {
                                id: demoUuid(`dpr-wi-${i + 1}-2`),
                                slNo: 2,
                                category: 'Super Structure Work',
                                description: 'Column & Slab Reinforcement Fixing',
                                unit: 'MT',
                                boqQuantity: 180,
                                alreadyExecuted: 70 + i * 5,
                                todaysProgram: 8,
                                yesterdayAchievement: 7.5,
                                cumulativeQuantity: 77.5 + i * 5,
                                balanceQuantity: 102.5 - i * 5,
                                remarks: 'BBS approved by consultant',
                            },
                        ],
                    },
                    resources: {
                        create: [
                            { id: demoUuid(`dpr-res-${i + 1}-1`), resourceType: 'MANPOWER', name: 'Masons & Carpenters', actualCount: 48, plannedCount: 50, availability: 'YES' },
                            { id: demoUuid(`dpr-res-${i + 1}-2`), resourceType: 'EQUIPMENT', name: 'Tower Crane & Concrete Pump', actualCount: 2, plannedCount: 2, availability: 'YES' },
                            { id: demoUuid(`dpr-res-${i + 1}-3`), resourceType: 'STAFF', name: 'Site Engineers & Supervisors', actualCount: 6, plannedCount: 6, availability: 'YES' },
                        ],
                    },
                    remarks: {
                        create: [
                            { id: demoUuid(`dpr-rem-${i + 1}-1`), category: 'EXECUTION RELATED', remarkText: 'Safety toolbox talk conducted at 08:00 AM with 100% attendance.' },
                        ],
                    },
                },
            });
        }
        for (let i = 0; i < 8; i++) {
            const proj = projects[i % projects.length];
            yield prisma.weeklyProgressReport.create({
                data: {
                    id: demoUuid(`wpr-${i + 1}`),
                    projectId: proj.id,
                    weekStart: daysAgo(56 - i * 7),
                    weekEnding: daysAgo(50 - i * 7),
                    milestones: `Week ${i + 1}: Superstructure Slab & Pier Cap Casting`,
                    plannedProgress: `${55 + i * 5}%`,
                    actualProgress: `${52 + i * 5}%`,
                    progressRemarks: 'Progress tracking within 3% variance of baseline schedule.',
                    issues: 'Minor intermittent power outage resolved via DG backup.',
                    risks: 'Monsoon concrete curing schedule risk',
                    safetySummary: 'Zero LTI incidents; 100% PPE compliance.',
                    qualitySummary: 'All slump & cube tests passed IS:456 limits.',
                    manpower: JSON.stringify([{ trade: 'Skilled', count: 55 }, { trade: 'Unskilled', count: 80 }]),
                    equipment: JSON.stringify([{ name: 'Tower Crane', status: 'Active' }, { name: 'RMC Mixer', status: 'Active' }]),
                    materials: JSON.stringify([{ item: 'Cement', consumed: '42 MT' }, { item: 'TMT Steel', consumed: '18 MT' }]),
                    teamPerformance: 'High productivity across structural & MEP gangs',
                    createdById: users[i % 2 === 0 ? 'user-project' : 'user-project-2'].id,
                },
            });
        }
        for (let i = 0; i < 8; i++) {
            yield prisma.equipmentMaintenance.create({
                data: {
                    id: demoUuid(`eq-maint-${i + 1}`),
                    equipmentId: `EQ-${100 + i}`,
                    maintenanceType: ['Preventive Service', 'Hydraulic Seal Replacement', 'Safety Calibration'][i % 3],
                    notes: 'Completed during Sunday maintenance window',
                    nextService: 250 + i * 50,
                },
            });
        }
        for (let i = 0; i < 12; i++) {
            yield prisma.laborLog.create({
                data: {
                    id: demoUuid(`labor-${i + 1}`),
                    trade: ['Mason', 'Bar Bender', 'Carpenter', 'Electrician', 'Welder', 'Helper'][i % 6],
                    workers: 12 + (i % 15),
                    hours: 8,
                    overtime: i % 3 === 0 ? 2 : 0,
                },
            });
        }
        for (let i = 0; i < 8; i++) {
            yield prisma.budgetAdjustment.create({
                data: {
                    id: demoUuid(`budget-adj-${i + 1}`),
                    category: ['Steel Escalation', 'Piling Depth Variation', 'Value Engineering Savings', 'MEP Upgrade'][i % 4],
                    adjustmentType: i % 3 === 2 ? 'decrease' : 'increase',
                    amount: 250000 + i * 75000,
                    reason: 'Revised BOQ scope approved by client PMC',
                    effectiveDate: daysAgo(20 - i * 2),
                    approver: 'Vikramaditya Roy (MD)',
                },
            });
        }
        console.log('✓ Created 14 issue reports, 10 DPRs, 8 WPRs, and site ops logs');
        // ---------------------------------------------------------------------------
        // 14. EVENTS (22), NOTIFICATIONS (44), MESSAGES (16), DOCUMENTS (10)
        // ---------------------------------------------------------------------------
        const eventTypes = ['Meeting', 'Inspection', 'Deadline', 'Audit', 'Training'];
        const eventNames = [
            'Monthly MD Executive Review',
            'Metro Viaduct Pier P-12 Load Test',
            'Safety & Scaffolding Compliance Audit',
            'Tender Technical Bid Submission Cutoff',
            'Vendor Rate Contract Negotiation',
            'Client Design Sign-off Walkthrough',
            'GST & TDS Monthly Reconciliation',
            'Central Warehouse Stock Verification',
        ];
        // Ensure every demo user has upcoming & recent calendar events
        let eventCount = 0;
        for (let uIdx = 0; uIdx < userSpecs.length; uIdx++) {
            const u = users[userSpecs[uIdx].key];
            for (let k = 0; k < 2; k++) {
                yield prisma.event.create({
                    data: {
                        id: demoUuid(`event-${uIdx + 1}-${k + 1}`),
                        name: eventNames[(uIdx + k) % eventNames.length],
                        type: eventTypes[(uIdx + k) % eventTypes.length],
                        date: k === 0 ? daysFromNow((uIdx % 10) + 1) : daysAgo((uIdx % 5) + 1),
                        time: k === 0 ? '10:30 AM' : '03:00 PM',
                        description: `Scheduled ${eventTypes[(uIdx + k) % eventTypes.length].toLowerCase()} for ${u.name}.`,
                        createdById: u.id,
                    },
                });
                eventCount++;
            }
        }
        const notifTemplates = [
            { type: 'project', message: 'New task assigned: Pour M35 RCC Pile Cap Grid A-1 to A-8.' },
            { type: 'material', message: 'Material Request MR-2026-1002 has been approved and queued for dispatch.' },
            { type: 'invoice', message: 'Client Bill CB-2026-402 has been approved for ₹1,136,800.' },
            { type: 'design', message: 'Drawing "Foundation Pile Layout & Section Rev-3" moved to APPROVED.' },
            { type: 'system', message: 'Low stock alert: ACROGAN dropped to 35 PIECE (safety stock: 80).' },
            { type: 'tender', message: 'New tender TND-2026-501 submitted for Metro Elevated Viaduct Phase II.' },
        ];
        let notifCount = 0;
        for (let uIdx = 0; uIdx < userSpecs.length; uIdx++) {
            const u = users[userSpecs[uIdx].key];
            for (let n = 0; n < 4; n++) {
                const tpl = notifTemplates[(uIdx + n) % notifTemplates.length];
                yield prisma.notification.create({
                    data: {
                        id: demoUuid(`notif-${uIdx + 1}-${n + 1}`),
                        to: u.id,
                        type: tpl.type,
                        message: tpl.message,
                        read: n >= 2, // 2 unread + 2 read per user
                        createdAt: daysAgo(n),
                    },
                });
                notifCount++;
            }
        }
        for (let i = 0; i < 16; i++) {
            const sender = users[userSpecs[i % userSpecs.length].key];
            const receiver = users[userSpecs[(i + 1) % userSpecs.length].key];
            yield prisma.message.create({
                data: {
                    id: demoUuid(`msg-${i + 1}`),
                    from: sender.id,
                    to: receiver.id,
                    content: `Update #${i + 1}: Please review the latest site progress & material dispatch status before 5 PM.`,
                },
            });
        }
        for (let i = 0; i < 10; i++) {
            const owner = users[userSpecs[i % userSpecs.length].key];
            yield prisma.document.create({
                data: {
                    id: demoUuid(`doc-${i + 1}`),
                    title: [
                        'Standard Operating Procedure - Concrete Pouring',
                        'HSE Construction Safety Manual 2026',
                        'Vendor Empanelment & KYC Checklist',
                        'RA Billing Format & Measurement Guidelines',
                        'Tower Crane Daily Pre-Operation Checklist',
                        'BOQ Rate Analysis Master Sheet',
                        'Material Indent & Gate Pass Policy',
                        'IS 456 Concrete Mix Design Report M35',
                        'Monthly HR Attendance & Overtime Policy',
                        'Client Handover & Snag List Protocol',
                    ][i],
                    content: `Official ConstructFlow ERP controlled document #${i + 1} for ${owner.name}.`,
                    userId: owner.id,
                },
            });
        }
        console.log(`✓ Created ${eventCount} calendar events, ${notifCount} notifications, 16 messages, and 10 documents`);
        printSummary(users);
    });
}
function printSummary(users) {
    console.log('\n============================================================');
    console.log('🎉 MASSIVE DEMO SEED COMPLETE!');
    console.log(`🔑 Password for all demo accounts: ${DEMO_PASSWORD}`);
    console.log('============================================================');
    Object.values(users).forEach((u) => {
        console.log(`  • ${u.role.padEnd(15)} -> ${u.email}`);
    });
    console.log('============================================================\n');
}
main()
    .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
})
    .finally(() => __awaiter(void 0, void 0, void 0, function* () {
    yield prisma.$disconnect();
}));
