const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();

// 读取数据文件
function loadData() {
    try {
        const dataPath = path.join(__dirname, 'items.json');
        const data = fs.readFileSync(dataPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('读取数据文件失败:', error);
        return [];
    }
}

// 获取所有唯一商家
function getUniqueShops(data, keyword = '') {
    const shopsMap = new Map();
    const norm = s => (s || '').toString().toLowerCase().trim();
    
    data.forEach(item => {
        // 如果有关键词，进行模糊匹配
        if (keyword && !norm(item.shop_name).includes(norm(keyword))) {
            return;
        }
        
        // 只添加每个商家一次
        if (!shopsMap.has(item.shop_id)) {
            shopsMap.set(item.shop_id, {
                shop_id: item.shop_id,
                shop_name: item.shop_name,
                category: '餐馆' // 根据要求，默认为餐馆类别
            });
        }
    });
    
    return Array.from(shopsMap.values());
}

// GET /shops 接口
app.get('/shops', (req, res) => {
    try {
        const data = loadData();
        
        // 获取查询参数
        const q = req.query.q || '';
        // 使用安全的limit值
        const limit = getSafeLimit(req.query.limit);
        const offset = parseInt(req.query.offset) || 0;
        
        // 获取过滤后的商家列表
        const filteredShops = getUniqueShops(data, q);
        
        // 分页
        const paginatedShops = filteredShops.slice(offset, offset + limit);
        
        // 返回响应
        res.json({
            total: filteredShops.length,
            shops: paginatedShops
        });
    } catch (error) {
        console.error('处理请求失败:', error);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 价格命中函数（兼容单价 & 区间价）
function priceHit(it, min, max) {
    const lo = (it.price_min != null) ? it.price_min : it.price;
    const hi = (it.price_max != null) ? it.price_max : it.price;
    // 无价格信息：若没设过滤则放行
    if (lo == null && hi == null) return (min == null && max == null);
    if (min != null && hi != null && Number(hi) < Number(min)) return false;
    if (max != null && lo != null && Number(lo) > Number(max)) return false;
    return true;
}

// 根据商家ID获取菜品
function getShopItems(data, shopId, filters = {}) {
    // 转换shopId为数字进行比较
    const shopIdNum = parseInt(shopId);
    // 过滤指定商家的菜品
    let items = data.filter(item => item.shop_id === shopIdNum);
    
    // 应用各种过滤条件
    if (filters.q) {
        const keyword = filters.q.toLowerCase();
        items = items.filter(item => 
            (item.item_name || '').toLowerCase().includes(keyword) ||
            (item.description || '').toLowerCase().includes(keyword) ||
            (item.section || '').toLowerCase().includes(keyword)
        );
    }
    
    if (filters.section) {
        const sec = (filters.section || '').toLowerCase().trim();
        items = items.filter(item => ((item.section || '').toLowerCase()).includes(sec));
    }
    
    if (filters.price_gte != null || filters.price_lte != null) {
        items = items.filter(it => priceHit(it, filters.price_gte, filters.price_lte));
    }
    
    return items;
}

// 获取商家信息
function getShopInfo(data, shopId) {
    // 转换shopId为数字进行比较
    const shopIdNum = parseInt(shopId);
    const item = data.find(item => item.shop_id === shopIdNum);
    if (!item) return null;
    
    return {
        shop_id: item.shop_id,
        shop_name: item.shop_name,
        category: '餐馆'
    };
}

// GET /shops/:id/items 接口（优先）
app.get('/shops/:id/items', (req, res) => {
    try {
        const startTime = Date.now();
        const data = loadData();
        const shopId = req.params.id;
        
        // 获取查询参数
        const filters = {
            q: req.query.q,
            section: req.query.section,
            price_gte: req.query.price_gte,
            price_lte: req.query.price_lte
        };
        
        const limit = parseInt(req.query.limit) || 20;
        const offset = parseInt(req.query.offset) || 0;
        
        // 获取商家信息
        const shop = getShopInfo(data, shopId);
        if (!shop) {
            return res.status(404).json({ error: '商家不存在' });
        }
        
        // 获取过滤后的菜品列表
        const filteredItems = getShopItems(data, shopId, filters);
        
        // 分页
        const paginatedItems = filteredItems.slice(offset, offset + limit);
        
        // 记录日志
        const queryStr = Object.keys(req.query).length > 0 ? `?${new URLSearchParams(req.query).toString()}` : '';
        console.log(`GET /shops/${shopId}/items${queryStr} - ${Date.now() - startTime}ms`);
        
        // 格式化菜品数据，确保返回正确的字段名
        const formattedItems = paginatedItems.map(item => ({
            id: item.shop_id + '_' + item.item_name,
            name: item.item_name,
            section: item.section,
            price: item.price ?? null,
            price_min: item.price_min ?? null,
            price_max: item.price_max ?? null,
            price_raw: item.price_raw ?? null,
            description: item.description || ''
        }));
        
        // 返回响应
        res.json({
            shop,
            total: filteredItems.length,
            items: formattedItems
        });
    } catch (error) {
        console.error('处理请求失败:', error);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// GET /shops/items?shop_id= 接口（备用）
app.get('/shops/items', (req, res) => {
    try {
        const shopId = req.query.shop_id;
        if (!shopId) return res.status(400).json({ error: '缺少shop_id参数' });

        const data = loadData();
        const shop = getShopInfo(data, shopId);
        if (!shop) return res.status(404).json({ error: '商家不存在' });

        const filters = {
            q: req.query.q,
            section: req.query.section,
            price_gte: req.query.price_gte,
            price_lte: req.query.price_lte
        };
        // 使用安全的limit值
        const limit = getSafeLimit(req.query.limit);
        const offset = parseInt(req.query.offset) || 0;

        let items = getShopItems(data, shopId, filters);
        const paged = items.slice(offset, offset + limit);

        const formattedItems = paged.map(item => ({
            id: item.shop_id + '_' + item.item_name,
            name: item.item_name,
            section: item.section,
            price: item.price ?? null,
            price_min: item.price_min ?? null,
            price_max: item.price_max ?? null,
            price_raw: item.price_raw ?? null,
            description: item.description || ''
        }));

        res.json({ shop, total: items.length, items: formattedItems });
    } catch (e) {
        console.error('处理请求失败:', e);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 限制limit的最大值
function getSafeLimit(limit) {
    const parsedLimit = parseInt(limit) || 20;
    return Math.min(Math.max(parsedLimit, 1), 50); // 限制在1-50之间
}

// 规范化工具
const norm = s => (s || '').toString().toLowerCase().trim();

// 全局找菜：支持 q / shop_id / shop_name / section / 价格区间 / 分页
app.get('/foods/search', (req, res) => {
  const startTime = Date.now();
  try {
    console.log(`请求: /foods/search ${JSON.stringify(req.query)}`);
    
    const data = loadData();
    const {
      q = '',               // 关键词：菜名/系列
      shop_id,              // 可选：限制在某店
      shop_name = '',       // 可选：按店名模糊
      section = '',         // 可选：系列/分组
      price_gte,            // 可选：最低价
      price_lte,            // 可选：最高价
      limit = 20,
      offset = 0
    } = req.query;

    const sid = shop_id ? Number(shop_id) : null;
    const qn = norm(q), sn = norm(shop_name), secn = norm(section);
    const safeLimit = getSafeLimit(limit);
    
    let items = data.filter(it => {
      if (sid && it.shop_id !== sid) return false;
      if (shop_name && !norm(it.shop_name).includes(sn)) return false;
      if (qn && !(norm(it.item_name).includes(qn) || norm(it.section).includes(qn))) return false;
      if (secn && !norm(it.section).includes(secn)) return false;
      if (!priceHit(it, price_gte, price_lte)) return false; // 兼容单价 & 区间价
      return true;
    });

    const total = items.length;
    const start = Number(offset) || 0;
    const end   = start + safeLimit;
    const page  = items.slice(start, end).map(it => ({
      shop_id:   it.shop_id,
      shop_name: it.shop_name,
      name:      it.item_name,
      section:   it.section,
      price:     it.price ?? null,
      price_min: it.price_min ?? null,
      price_max: it.price_max ?? null,
      price_raw: it.price_raw ?? null,
      id:        it.shop_id + '_' + it.item_name
    }));

    const duration = Date.now() - startTime;
    console.log(`响应: /foods/search 耗时${duration}ms, 返回${page.length}/${total}条`);
    
    res.json({ total, items: page });
  } catch (e) {
    const duration = Date.now() - startTime;
    console.error(`错误: /foods/search 耗时${duration}ms, 错误:`, e);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

// 健康检查接口
app.get('/healthz', (req, res) => {
    res.json({ ok: true });
});

// 导出插件
module.exports = app;

// 如果直接运行该文件，则启动服务器
if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`服务器运行在 http://localhost:${PORT}`);
    });
}