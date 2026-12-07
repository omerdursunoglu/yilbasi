---
trigger: always_on
---

# Otomatik Git Commit ve Push Kuralı

Bu workspace'te herhangi bir kod veya dosya değişikliği yaptığında, görevi tamamlamadan önce kullanıcının ayrıca söylemesini beklemeden değişiklikleri otomatik olarak commit edip GitHub'a (`origin main`) pushla.

- Hassas dosyaların (`.env` vb.) `.gitignore` ile hariç tutulduğundan emin ol.
- Anlamlı, kısa bir commit mesajı kullan.
