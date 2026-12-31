insert into public.delivery_zones(code,title,active,quote_by_phone,home,desk) values
('59',array['أفلو','Aflou'],true,true,null,null),
('60',array['بريكة','Barika'],true,true,null,null),
('61',array['القنطرة','El Kantara'],true,true,null,null),
('62',array['بئر العاتر','Bir El Ater'],true,true,null,null),
('63',array['العريشة','El Aricha'],true,true,null,null),
('64',array['قصر الشلالة','Ksar Chellala'],true,true,null,null),
('65',array['عين وسارة','Aïn Oussera'],true,true,null,null),
('66',array['مسعد','Messaad'],true,true,null,null),
('67',array['قصر البخاري','Ksar El Boukhari'],true,true,null,null),
('68',array['بوسعادة','Boussaâda'],true,true,null,null),
('69',array['الأبيض سيدي الشيخ','El Abiodh Sidi Cheikh'],true,true,null,null)
on conflict(code) do nothing;
