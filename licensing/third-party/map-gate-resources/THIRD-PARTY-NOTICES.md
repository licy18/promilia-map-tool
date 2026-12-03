# 第三方组件声明

## WinDivert

`resources/WinDivert.dll`、`resources/WinDivert64.sys` 来自 WinDivert 项目
（https://reqrypt.org/windivert.html ），采用 **LGPL-3.0** 许可。

* 本项目仅以**未修改的二进制形式**随包分发，未链接进本项目的可执行文件；
* LGPL 要求：分发时附带许可文本、允许用户替换该库。
  WinDivert 官方发布包内的 `LICENSE` 即为许可文本，请与二进制放在同一目录；
* 若你在发行版中去掉这两个文件，本项目**无法工作**（抓包依赖它）。

## 本项目自身

本仓库代码（`gate/`、`yoyo_gate.py`、`docs/`）为协议互操作性研究目的的独立实现。

## 游戏协议

`manjuu/gate/v3` 是游戏服务端协议的标识串，仅用于密钥派生的常量；
本项目与游戏厂商无关，未获其授权。
