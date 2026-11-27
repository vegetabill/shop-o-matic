class Item < ApplicationRecord
  belongs_to :household
  belongs_to :category, optional: true
  belongs_to :added_by_user, class_name: "User", foreign_key: :added_by_user_id, optional: true
  belongs_to :updated_by_user, class_name: "User", foreign_key: :updated_by_user_id, optional: true
  has_many :item_stores, dependent: :destroy
  has_many :stores, through: :item_stores
  has_many :shopping_trip_items, dependent: :destroy

  PRIORITIES = %w[none low high].freeze

  before_validation :canonicalize_name, if: :will_save_change_to_name?

  validates :name, presence: true
  validates :priority, inclusion: { in: PRIORITIES }
  validate :name_not_taken, if: :will_save_change_to_name_key?

  scope :on_list, -> { where(on_list: true) }

  # Every query word must appear in the name, in any order, ignoring case.
  scope :search, ->(q) {
    ItemName.tokens(q).reduce(all) do |rel, token|
      rel.where("items.name_key LIKE ?", "%#{sanitize_sql_like(token)}%")
    end
  }

  # Finds the household's item matching `name` (ignoring case, spacing, and
  # word order) and puts it back on the list, or creates a new one.
  # Returns [item, created]. `create_attrs` apply only to a new item;
  # `reuse_attrs` apply only to an existing one.
  def self.add_by_name!(household, name, create_attrs: {}, reuse_attrs: {})
    household.with_lock do
      key = ItemName.key(name)
      existing = key.present? && household.items.where(name_key: key).order(:id).first

      if existing
        existing.update!(reuse_attrs.merge(on_list: true))
        [existing, false]
      else
        [household.items.create!(create_attrs.merge(name: name, on_list: true)), true]
      end
    end
  end

  def add_to_list!
    update!(on_list: true)
  end

  def purchase!
    update!(purchased_at: Time.current)
  end

  def unpurchase!
    update!(purchased_at: nil)
  end

  def mark_unavailable!
    update!(on_list: false, purchased_at: nil)
  end

  def complete_shopping!
    update!(on_list: false, purchased_at: nil)
  end

  private

  def canonicalize_name
    descriptor_words = household ? household.descriptors.pluck(:word) : []
    self.name = ItemName.canonicalize(name, descriptor_words)
    self.name_key = ItemName.key(name)
  end

  def name_not_taken
    return if household_id.nil? || name_key.blank?

    other = Item.where(household_id: household_id, name_key: name_key).where.not(id: id).order(:id).first
    errors.add(:name, %(matches existing item "#{other.name}")) if other
  end
end
