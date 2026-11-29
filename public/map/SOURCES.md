# ParkWise 智慧游园地图 · 地理数据说明

## 数据与许可

底图地理数据库 © OpenStreetMap contributors，按照 Open Data Commons Open Database License 1.0（ODbL）提供。坐标采用 WGS84，GeoJSON 坐标顺序为经度、纬度。可按同一许可复制、改编和重新分发这份地理数据库。[OpenStreetMap 版权页](https://www.openstreetmap.org/copyright) · [ODbL 1.0 正文](https://opendatacommons.org/licenses/odbl/1-0/)

- [下载整理后的 GeoJSON](./geography.geojson)
- [下载可复现底图的 OSM XML 子集（gzip）](./osm-source.osm.gz)
- [下载 15 个项目、7 个景区的独立位置依据（OSM XML gzip）](./osm-places.osm.gz)
- [查看数据整理脚本](https://github.com/sadonglee6-hash/parkwise/blob/main/scripts/build-map-geography.py)
- [原始 OpenStreetMap API 查询](https://api.openstreetmap.org/api/0.6/map?bbox=116.666,39.850,116.692,39.869)

2026 年 11 月 29 日取得数据。原始 XML 的 SHA-256 为 `ec9436742bb11fd39a160a90186ee144d8e324a187e96bd08568a003318b220d`。离线源包保留此次整理使用的节点、道路线形、标签、编辑版本号和编辑时间。每个底图要素的 `properties.osm` 可拼接在 `https://www.openstreetmap.org/` 后查看来源对象；`osmVersion` 和 `updated` 对应采集时的对象版本。

## 图层含义与位置精度

| 图层 | 数据来源与表现 |
| --- | --- |
| 边界 | [way 740165118](https://www.openstreetmap.org/way/740165118) 的 OSM 名称为「北京环球度假区」，标签为 `tourism=theme_park`。地图保留这份标注的外缘。完整度假区、影城入园检票边界与游客可达范围各有不同，精确的入园边界仍待核实。 |
| 游客主入口区域 | [酒店官方说明](https://www.universalbeijingresort.com/en/hotel/univeral-studios-grand-hotel) 将酒店定位在影城主入口。[酒店建筑](https://www.openstreetmap.org/way/867200072) 下方的[步行通道](https://www.openstreetmap.org/way/1119510098) 连接前广场和园内好莱坞步道。标记取该通道中点，具体检票口以现场标识为准。 |
| 步行区域 | 从该通道沿真实共享节点选取 OSM 标注的步行网络，展示 70 段步道和 1 处步行广场。区分线型步道、明确标注的步行面、桥段及穿楼通道。数据筛除了车辆和服务道路、已标私有或受限的步道、与该网络分离的道路；无法确定步行通行许可的障碍节点不会用来传播连通性。闭合的步道环线只有在明确标注 `area=yes` 时才作为广场面。开放状态以现场为准。 |
| 地表 | 11 个水域、56 个树林或草地面、86 个建筑面均沿 OSM 记录的节点轮廓绘制。建筑体量和主题插画用于辨认场景。 |
| 服务设施 | 16 处洗手间、1 处自动取款机、1 处货币兑换点。已有独立标点的设施保留原始点坐标；以建筑面或设施面记录的对象取面内展示点，具体门口待核实。 |
| 景区与项目 | 景区名称和项目内容对照[官方园区列表](https://www.universalbeijingresort.com/zh_CN/map?content_type=play&type=list)。每个项目的位置依据和游客入口精度由独立项目图层记录。 |

静态数据库不提供道路开放、入口排队或设施营业状态。未核实的连接不加入底图，步道也不作导航线路承诺。原创主题插画和用户个人数据分别存放；此处下载的文件只包含开放地理资料。

## 项目和景区的原始对象

独立文件 `osm-places.osm.gz` 同样来自本次 OSM 快照，采用 ODbL 1.0。它含 14 个面对象及其全部节点、8 个独立引用的设施或地标点。去重后共 284 个节点。文件保留坐标、中英文名称、设施分类、版本和编辑时间，可用于复核 [项目与景区标点](https://github.com/sadonglee6-hash/parkwise/blob/main/src/mapPlaces.js)。园方资料单独链接，文件内仅收录 OSM 来源。该文件的 SHA-256 为 `75189aee0eb03cbffa19d90c6ab566a6dbbc8cce4f32e9d3fe5cd5f917e7e96d`。

| 项目 | OSM 对象 |
| --- | --- |
| 哈利·波特与禁忌之旅™ | way/1037134656 |
| 鹰马飞行™ | way/1037134657 |
| 侏罗纪世界大冒险 | way/765446329 |
| 飞越侏罗纪 | way/923050389 |
| 变形金刚：火种源争夺战 | way/923021469 |
| 霸天虎过山车 | way/1120176770 |
| 大黄蜂回旋机 | way/923050368 |
| 功夫熊猫：神龙大侠之旅 | way/910452355（共同馆体），另含两个同名骑乘点 node/8575679030、node/10245273694 |
| 炫转武侠 | node/10245273698 |
| 灯影传奇 | node/10245273688 |
| 神偷奶爸小黄人闹翻天 | node/10242568448 |
| 超萌漩漩涡、萌转过山车 | way/923064768（超级萌乐岛共用馆体） |
| 灯光，摄像，开拍！ | way/765446324 |
| 未来水世界特技表演 | way/1120176779 |

| 景区 | 聚焦参照的 OSM 对象 |
| --- | --- |
| 哈利·波特的魔法世界™ | way/923064763 |
| 变形金刚基地 | node/8575679038 |
| 侏罗纪世界努布拉岛 | node/8575679021 |
| 功夫熊猫盖世之地 | way/1120176778 |
| 小黄人乐园 | node/8575679020 |
| 好莱坞 | way/910437914 |
| 未来水世界 | way/1120176779 |

## 离线重建

在仓库根目录使用 Python 3 标准库执行以下命令，输出 `public/map/geography.geojson`。

```sh
python3 scripts/build-map-geography.py
```

使用已安装的 Node.js 和 Python 3 可离线复核全部项目与景区。脚本会核对直接引用点的经纬度、面对象的完整节点链、图钉是否落在来源轮廓内，以及补充引用的 OSM 对象。

```sh
python3 scripts/build-map-geography.py --verify-places public/map/osm-places.osm.gz
```

更新采集时，保存上面的原始 API XML，核对入口通道、地理范围和设施后，用下列命令分别提取底图和项目位置依据。底图的步道筛选只使用步行网络。

```sh
python3 scripts/build-map-geography.py source.osm --retrieved YYYY-MM-DD --archive-source public/map/osm-source.osm.gz --archive-places public/map/osm-places.osm.gz
```
