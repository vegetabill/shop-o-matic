class AddNameKeyToItems < ActiveRecord::Migration[8.0]
  class MigrationItem < ActiveRecord::Base
    self.table_name = "items"
  end

  def up
    add_column :items, :name_key, :string

    MigrationItem.reset_column_information
    MigrationItem.find_each do |item|
      item.update_column(:name_key, ItemName.key(item.name))
    end

    change_column_null :items, :name_key, false
    add_index :items, [:household_id, :name_key]
  end

  def down
    remove_index :items, [:household_id, :name_key]
    remove_column :items, :name_key
  end
end
