# A store's custom category order. No rows for a store means it uses the
# household's default order.
class CreateStoreCategories < ActiveRecord::Migration[8.0]
  def change
    create_table :store_categories do |t|
      t.references :store, null: false, foreign_key: { on_delete: :cascade }
      t.references :category, null: false, foreign_key: { on_delete: :cascade }
      t.integer :position, null: false

      t.timestamps
    end

    add_index :store_categories, [:store_id, :category_id], unique: true
  end
end
