# 商家与菜品查询服务

本服务提供商家列表和指定商家菜品查询的功能。

## API接口

### 1. 获取商家列表

```
GET /shops
```

**查询参数：**
- `q` (可选) - 搜索关键词，用于过滤商家名称
- `limit` (可选) - 返回结果数量限制，默认为20
- `offset` (可选) - 分页偏移量，默认为0

**响应格式：**
```json
{
  "total": 28,
  "shops": [
    {
      "shop_id": 1,
      "shop_name": "青春时尚",
      "category": "餐馆"
    }
  ]
}
```

### 2. 获取指定商家的菜品

```
GET /shops/:id/items
```

**路径参数：**
- `id` - 商家ID

**查询参数：**
- `q` (可选) - 搜索关键词，用于过滤菜品名称、描述或分类
- `section` (可选) - 按菜品分类过滤
- `price_gte` (可选) - 最低价格过滤
- `price_lte` (可选) - 最高价格过滤
- `limit` (可选) - 返回结果数量限制，默认为20
- `offset` (可选) - 分页偏移量，默认为0

**响应格式：**
```json
{
  "shop": {
    "shop_id": 1,
    "shop_name": "青春时尚",
    "category": "餐馆"
  },
  "total": 5,
  "items": [
    {
      "id": "1_吉利猪扒饭",
      "name": "吉利猪扒饭",
      "section": "套餐:",
      "price": 12,
      "price_min": null,
      "price_max": null,
      "price_raw": "12元",
      "description": ""
    },
    {
      "id": "8_云吞",
      "name": "云吞",
      "section": "云吞类",
      "price": null,
      "price_min": 7,
      "price_max": 10,
      "price_raw": "7-10元",
      "description": ""
    }
  ]
}
```

### 3. 获取指定商家的菜品（备用参数方式）

```
GET /shops/items?shop_id=1
```

**查询参数：**
- `shop_id` (必需) - 商家ID
- 其他参数同上面的接口

### 4. 健康检查

```
GET /healthz
```

**响应格式：**
```json
{
  "ok": true
}
```

### 5. 全局菜品搜索

```
GET /foods/search
```

跨店搜索菜品，支持关键词、价格区间、店铺筛选等功能。

**查询参数：**
- `q`: 关键词，模糊匹配菜名或分组
- `shop_id`: 可选，限制在特定店铺
- `shop_name`: 可选，按店铺名模糊搜索
- `section`: 可选，按分组模糊搜索
- `price_gte`: 可选，最低价格
- `price_lte`: 可选，最高价格
- `limit`: 可选，每页数量（1-50，默认20）
- `offset`: 可选，偏移量（默认0）

**响应示例：**
```json
{
  "total": 3,
  "items": [
    {
      "shop_id": 8,
      "shop_name": "沙县小吃",
      "name": "香拌云吞：7-",
      "section": "云吞类",
      "price": null,
      "price_min": 7,
      "price_max": 10,
      "price_raw": "7.0-10.0元",
      "id": "8_香拌云吞：7-"
    }
  ]
}
```

## 测试用例

### 阶段2功能测试
- `GET /shops`: 获取所有商家
- `GET /shops?limit=5`: 分页获取商家
- `GET /shops?q=沙县`: 按关键词搜索商家
- `GET /shops/3/items`: 返回泰岛蛋的所有菜品
- `GET /shops/3/items?q=蛋包饭`: 搜索蛋包饭相关菜品
- `GET /shops/8/items?section=云吞&price_lte=10`: 测试价格区间和section模糊匹配（支持区间价）
- `GET /shops/items?shop_id=8&section=云吞&price_lte=10`: 测试备用路由（直接返回JSON，不重定向）
- `GET /healthz`: 健康检查

### 阶段3功能测试（全局找菜）
- `GET /foods/search?q=鸡腿&price_lte=15`: 跨店搜索15元以内的鸡腿相关菜品
- `GET /foods/search?q=云吞&shop_name=沙县`: 搜索沙县小吃的云吞相关菜品
- `GET /foods/search?section=蛋包饭&price_gte=13&price_lte=15`: 搜索特定价格区间的蛋包饭系列菜品
- `GET /foods/search?limit=50`: 测试最大限制（最多返回50条）

1. **安装依赖：**
   ```
   npm install
   ```

2. **启动服务：**
   ```
   npm start
   ```
   服务将运行在 http://localhost:3000，端口可通过环境变量 `PORT` 配置。

3. **环境变量：**
   - `PORT` - 服务端口，默认为3000

## 数据来源

服务从同目录下的 `items.json` 文件读取数据。