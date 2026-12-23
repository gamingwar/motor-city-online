-- Add the requested black 1970 Chevrolet Chevelle SS 454 to the shared online catalog.
insert into public.vehicle_catalog (make, model, model_year, vehicle_class, rarity)
values ('Chevrolet', 'Chevelle SS 454', 1970, 'muscle', 'rare')
on conflict (make, model, model_year) do nothing;

update public.vehicle_catalog
set dealer_price = 38500,
    horsepower = 450,
    curb_weight = 3850,
    zero_to_sixty = 5.2
where make = 'Chevrolet' and model = 'Chevelle SS 454' and model_year = 1970;
