# 订单与进货工作台

用于记录订单和进货，按板子、棱镜三、棱镜五统计订单数量、累计进货和待补数量。支持平台、买家昵称、搜索筛选、编辑删除、CSV 导出、JSON 备份和导入。

## 数据保存

GitHub Pages 是静态网页。订单和进货记录保存在当前浏览器的本地存储中，不会提交到 GitHub，也不会自动同步到其他设备。请定期使用“备份 JSON”保存完整记录；在另一浏览器使用“导入备份”恢复。清除网站数据可能删除本地记录。

## 开发

```bash
npm install
npm run typecheck
npm run build
```

构建文件输出到 `docs/`，GitHub Pages 从 `main` 分支的 `/docs` 发布。
