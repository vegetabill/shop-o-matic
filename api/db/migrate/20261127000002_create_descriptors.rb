class CreateDescriptors < ActiveRecord::Migration[8.0]
  # Inline copy of Household::DEFAULT_DESCRIPTORS at the time of this migration,
  # so later edits to the constant don't change what this migration seeds.
  DEFAULT_WORDS = %w[
    canned chopped cooked diced dried fresh frozen grated ground low-fat nonfat
    organic raw salted shredded sliced smoked sweetened unsalted unsweetened whole
  ].freeze

  def up
    create_table :descriptors do |t|
      t.references :household, null: false, foreign_key: true
      t.string :word, null: false

      t.timestamps
    end

    add_index :descriptors, [:household_id, :word], unique: true

    now = Time.current
    household_ids = select_values("SELECT id FROM households")
    rows = household_ids.product(DEFAULT_WORDS).map do |household_id, word|
      { household_id: household_id, word: word, created_at: now, updated_at: now }
    end
    Class.new(ActiveRecord::Base) { self.table_name = "descriptors" }.insert_all(rows) if rows.any?
  end

  def down
    drop_table :descriptors
  end
end
