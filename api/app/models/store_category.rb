# One entry in a store's custom category order.
class StoreCategory < ApplicationRecord
  belongs_to :store
  belongs_to :category
end
