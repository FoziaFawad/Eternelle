const { connectDB } = require('./config/db');
const { User, USER_ROLES } = require('./models/User');
const { Category, CATEGORY_TYPES } = require('./models/Category');
const { Shop, SHOP_STATUS } = require('./models/Shop');
const { Product, PRODUCT_STATUS } = require('./models/Product');
const { PlatformSetting } = require('./models/PlatformSetting');
const { AuditLog } = require('./models/AuditLog');

const DEFAULT_PRODUCT_CATEGORIES = [
    {
        name: 'Rings',
        slug: 'rings',
        type: CATEGORY_TYPES.PRODUCT,
        label: 'Rings & Solitaires',
        subtitle: 'Unheated sapphires, imperial diamonds & signets',
        image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85',
        sortOrder: 1
    },
    {
        name: 'Necklaces',
        slug: 'necklaces',
        type: CATEGORY_TYPES.PRODUCT,
        label: 'Fine Necklaces',
        subtitle: 'Swat emerald cascades & 18K gold pendants',
        image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85',
        sortOrder: 2
    },
    {
        name: 'Earrings',
        slug: 'earrings',
        type: CATEGORY_TYPES.PRODUCT,
        label: 'Drop Earrings',
        subtitle: 'Burmese ruby clusters & diamond chandeliers',
        image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85',
        sortOrder: 3
    },
    {
        name: 'Bracelets',
        slug: 'bracelets',
        type: CATEGORY_TYPES.PRODUCT,
        label: 'Bracelets & Silver 925',
        subtitle: 'Diamond tennis lines & hallmarked 925 cuffs',
        image: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85',
        sortOrder: 4
    }
];

const DEFAULT_SHOP_CATEGORIES = [
    {
        name: 'Flagship Houses',
        slug: 'flagship-houses',
        type: CATEGORY_TYPES.SHOP,
        label: 'Flagship Houses',
        subtitle: 'Premier gemstone houses with certified provenance',
        image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1000&q=85',
        sortOrder: 1
    },
    {
        name: 'Diamond & Platinum Maisons',
        slug: 'diamond-platinum-maisons',
        type: CATEGORY_TYPES.SHOP,
        label: 'Diamond & Platinum Maisons',
        subtitle: 'Contemporary architectural diamond & platinum studios',
        image: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=1000&q=85',
        sortOrder: 2
    },
    {
        name: 'Silver 925 & Heritage Artisans',
        slug: 'silver-925-heritage-artisans',
        type: CATEGORY_TYPES.SHOP,
        label: 'Silver 925 & Heritage Artisans',
        subtitle: 'Hand-forged hallmarked Sterling Silver 925 & heritage metalwork',
        image: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=1000&q=85',
        sortOrder: 3
    }
];

async function ensureEssentialData() {
    await PlatformSetting.getGlobal();

    for (const cat of [...DEFAULT_PRODUCT_CATEGORIES, ...DEFAULT_SHOP_CATEGORIES]) {
        await Category.findOneAndUpdate(
            { type: cat.type, slug: cat.slug },
            { $setOnInsert: cat },
            { upsert: true, new: true }
        );
    }
}

async function seedFullDatabase() {
    await connectDB();
    await ensureEssentialData();

    const prodCats = {};
    for (const c of await Category.find({ type: CATEGORY_TYPES.PRODUCT })) {
        prodCats[c.name] = c;
    }

    const shopCats = {};
    for (const c of await Category.find({ type: CATEGORY_TYPES.SHOP })) {
        shopCats[c.name] = c;
    }

    async function upsertUser({ name, email, password, role, whatsappNumber = '', phone = '', shippingAddress = '' }) {
        let user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            const passwordHash = await User.hashPassword(password);
            user = await User.create({
                name,
                email: email.toLowerCase(),
                passwordHash,
                role,
                whatsappNumber,
                phone,
                shippingAddress,
                status: 'ACTIVE'
            });
        }
        return user;
    }

    const admin = await upsertUser({
        name: 'Admin Sovereign',
        email: 'admin@eternelle.com',
        password: 'Admin@Eternelle1',
        role: USER_ROLES.ADMIN,
        whatsappNumber: '+923000000001'
    });

    const sellerFawad = await upsertUser({
        name: 'Fawad Ali',
        email: 'fawad@gems.com',
        password: 'Seller@Eternelle1',
        role: USER_ROLES.SELLER,
        whatsappNumber: '+923001234567'
    });

    const sellerElena = await upsertUser({
        name: 'Elena Rostova',
        email: 'elena@lumina.com',
        password: 'Seller@Eternelle1',
        role: USER_ROLES.SELLER,
        whatsappNumber: '+33612345678'
    });

    const sellerMarco = await upsertUser({
        name: 'Marco Valencia',
        email: 'marco@valencia.com',
        password: 'Seller@Eternelle1',
        role: USER_ROLES.SELLER,
        whatsappNumber: '+393471234567'
    });

    const sellerZaveri = await upsertUser({
        name: 'Zara Zaveri',
        email: 'zara@royalzaveri.com',
        password: 'Seller@Eternelle1',
        role: USER_ROLES.SELLER,
        whatsappNumber: '+923219876543'
    });

    await upsertUser({
        name: 'Aurelia Collector',
        email: 'buyer@eternelle.com',
        password: 'Buyer@Eternelle1',
        role: USER_ROLES.BUYER,
        phone: '+923009998877',
        shippingAddress: 'Suite 400, Clifton Block 4, Karachi'
    });

    async function upsertShop(data) {
        let shop = await Shop.findOne({ slug: data.slug });
        if (!shop) {
            shop = await Shop.create(data);
        }
        return shop;
    }

    const fawadShop = await upsertShop({
        name: 'Fawad Gems',
        slug: 'fawad-gems',
        ownerId: sellerFawad._id,
        categoryId: shopCats['Flagship Houses']._id,
        origin: 'Karachi & Geneva',
        description: 'Flagship curator of certified unheated Kashmir sapphires, Swat Valley emeralds, and sovereign 18K gold heirlooms.',
        specialties: ['Kashmir Sapphires', 'Swat Emeralds', '18K Sovereign Gold'],
        banner: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1000&q=85',
        whatsappNumber: sellerFawad.whatsappNumber,
        contactEmail: sellerFawad.email,
        address: 'Zamzama Boulevard, Clifton, Karachi',
        status: SHOP_STATUS.VERIFIED,
        rating: 4.9,
        salesCount: 1240
    });

    const luminaShop = await upsertShop({
        name: 'Lumina Haute Joaillerie',
        slug: 'lumina-haute',
        ownerId: sellerElena._id,
        categoryId: shopCats['Diamond & Platinum Maisons']._id,
        origin: 'Paris',
        description: 'Contemporary architectural VVS1 diamond solitaires, precision platinum settings, and heirloom tennis bracelets.',
        specialties: ['VVS1 Diamonds', 'Platinum 950', 'Tennis Bracelets'],
        banner: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=1000&q=85',
        whatsappNumber: sellerElena.whatsappNumber,
        contactEmail: sellerElena.email,
        address: '14 Place Vendôme, Paris',
        status: SHOP_STATUS.VERIFIED,
        rating: 4.8,
        salesCount: 850
    });

    const valenciaShop = await upsertShop({
        name: 'Valencia Silver & Gems',
        slug: 'valencia-gems',
        ownerId: sellerMarco._id,
        categoryId: shopCats['Silver 925 & Heritage Artisans']._id,
        origin: 'Milan',
        description: 'Hand-forged hallmarked Sterling Silver 925 cuffs and rings inlaid with Badakhshan lapis lazuli and tourmaline.',
        specialties: ['Hallmarked 925 Silver', 'Lapis Lazuli', 'Artisanal Cuffs'],
        banner: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=1000&q=85',
        whatsappNumber: sellerMarco.whatsappNumber,
        contactEmail: sellerMarco.email,
        address: 'Via Monte Napoleone 18, Milan',
        status: SHOP_STATUS.VERIFIED,
        rating: 4.9,
        salesCount: 430
    });

    const zaveriShop = await upsertShop({
        name: 'Royal Zaveri Atelier',
        slug: 'royal-zaveri',
        ownerId: sellerZaveri._id,
        categoryId: shopCats['Silver 925 & Heritage Artisans']._id,
        origin: 'Lahore & Jaipur',
        description: 'Heritage goldsmiths reviving Mughal-inspired Burmese ruby chandelier earrings and rose-gold bridal parures.',
        specialties: ['Burmese Rubies', '18K Rose Gold', 'Heritage Drop Earrings'],
        banner: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=1000&q=85',
        whatsappNumber: sellerZaveri.whatsappNumber,
        contactEmail: sellerZaveri.email,
        address: 'MM Alam Road, Gulberg III, Lahore',
        status: SHOP_STATUS.PENDING_REVIEW,
        rating: 4.9,
        salesCount: 190
    });

    const seedProducts = [
        {
            title: 'The Royal Kashmir Sapphire Ring',
            slug: 'royal-kashmir-sapphire-ring',
            shopId: fawadShop._id,
            sellerId: sellerFawad._id,
            categoryId: prodCats['Rings']._id,
            price: 14500,
            metal: '18K White Gold',
            carat: '3.5 ct',
            hallmark: 'GIA-8841209',
            image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85',
            description: 'Unheated 3.5 carat cushion-cut Kashmir sapphire flanked by tapered baguette diamonds with GIA origin certification.',
            stock: 3,
            featured: true,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Swat Emerald Cascade Necklace',
            slug: 'swat-emerald-cascade-necklace',
            shopId: fawadShop._id,
            sellerId: sellerFawad._id,
            categoryId: prodCats['Necklaces']._id,
            price: 28000,
            metal: '18K Yellow Gold',
            carat: '5.2 ct',
            hallmark: 'GUB-449012',
            image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85',
            description: 'Vivid green step-cut Swat Valley emeralds suspended in handcrafted 18K yellow gold settings.',
            stock: 2,
            featured: true,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Solitaire Imperial Diamond Ring',
            slug: 'solitaire-imperial-diamond-ring',
            shopId: luminaShop._id,
            sellerId: sellerElena._id,
            categoryId: prodCats['Rings']._id,
            price: 9800,
            metal: 'Platinum',
            carat: '2.0 ct',
            hallmark: 'GIA-5510293',
            image: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=900&q=85',
            description: 'VVS1 clarity round brilliant cut diamond set on a knife-edge platinum 950 cathedral band.',
            stock: 5,
            featured: true,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Burmese Ruby & Diamond Earrings',
            slug: 'burmese-ruby-diamond-earrings',
            shopId: zaveriShop._id,
            sellerId: sellerZaveri._id,
            categoryId: prodCats['Earrings']._id,
            price: 6200,
            metal: '18K Rose Gold',
            carat: '1.8 ct',
            hallmark: 'SSEF-772190',
            image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85',
            description: 'Vintage-inspired chandelier drop earrings set with pigeon-blood Burmese rubies and rose-cut diamonds.',
            stock: 4,
            featured: false,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Imperial Diamond Tennis Bracelet',
            slug: 'imperial-diamond-tennis-bracelet',
            shopId: luminaShop._id,
            sellerId: sellerElena._id,
            categoryId: prodCats['Bracelets']._id,
            price: 11500,
            metal: '18K White Gold',
            carat: '6.0 ct',
            hallmark: 'GIA-9902145',
            image: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85',
            description: 'Continuous line of matched F-color VVS round brilliant diamonds with dual-safety box clasp.',
            stock: 3,
            featured: false,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Badakhshan Lapis & Silver 925 Cuff',
            slug: 'badakhshan-lapis-silver-925-cuff',
            shopId: valenciaShop._id,
            sellerId: sellerMarco._id,
            categoryId: prodCats['Bracelets']._id,
            price: 1850,
            metal: 'Silver 925',
            carat: '14.0 ct',
            hallmark: '925-MIL-019',
            image: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=900&q=85',
            description: 'Deep ultramarine Badakhshan lapis lazuli inlaid in hand-forged hallmarked Sterling Silver 925.',
            stock: 6,
            featured: false,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Sovereign Gold Pearl & Diamond Collar',
            slug: 'sovereign-gold-pearl-diamond-collar',
            shopId: fawadShop._id,
            sellerId: sellerFawad._id,
            categoryId: prodCats['Necklaces']._id,
            price: 16800,
            metal: '18K Yellow Gold',
            carat: '4.4 ct',
            hallmark: 'GIA-6642190',
            image: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=900&q=85',
            description: 'Architectural 18K yellow gold collar accented with natural pearl drops and pavé diamonds.',
            stock: 2,
            featured: false,
            status: PRODUCT_STATUS.APPROVED
        },
        {
            title: 'Aurum Pavé Halo Solitaire',
            slug: 'aurum-pave-halo-solitaire',
            shopId: fawadShop._id,
            sellerId: sellerFawad._id,
            categoryId: prodCats['Rings']._id,
            price: 8900,
            metal: '18K Rose Gold',
            carat: '1.6 ct',
            hallmark: 'GIA-3320184',
            image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=900&q=85',
            description: 'Brilliant solitaire framed by a delicate 18K rose gold pavé gallery.',
            stock: 4,
            featured: false,
            status: PRODUCT_STATUS.APPROVED
        }
    ];

    for (const p of seedProducts) {
        await Product.findOneAndUpdate(
            { slug: p.slug },
            { $setOnInsert: p },
            { upsert: true, new: true }
        );
    }

    const logCount = await AuditLog.countDocuments();
    if (logCount === 0) {
        await AuditLog.create({
            actorId: admin._id,
            actorName: admin.name,
            actorRole: admin.role,
            action: 'DATABASE_SEEDED',
            targetType: 'SYSTEM',
            targetLabel: 'Éternelle Gems MongoDB',
            details: 'Initialized categories, verified ateliers, catalog inventory, and platform governance settings.'
        });
    }

    const counts = {
        users: await User.countDocuments(),
        categories: await Category.countDocuments(),
        shops: await Shop.countDocuments(),
        products: await Product.countDocuments()
    };

    console.log('[Seed] MongoDB seed completed:', counts);
    return counts;
}

if (require.main === module) {
    seedFullDatabase()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error('[Seed] Failed:', err);
            process.exit(1);
        });
}

module.exports = { ensureEssentialData, seedFullDatabase };
