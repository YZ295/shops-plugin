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
    
    data.forEach(item => {
        // 如果有关键词，进行模糊匹配
        if (keyword && !item.shop_name.includes(keyword)) {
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
        const limit = parseInt(req.query.limit) || 20;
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

// 导出插件
module.exports = app;

// 如果直接运行该文件，则启动服务器
if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`服务器运行在 http://localhost:${PORT}`);
    });
}