class Household < ApplicationRecord
  has_many :household_memberships, dependent: :destroy
  has_many :users, through: :household_memberships
  has_many :stores, dependent: :destroy
  has_many :categories, dependent: :destroy
  has_many :descriptors, dependent: :destroy
  has_many :items, dependent: :destroy
  has_many :shopping_trips, dependent: :destroy

  validates :name, presence: true
  validates :share_token, presence: true, uniqueness: true

  before_validation :generate_share_token, on: :create

  SHARE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'.chars.freeze
  SHARE_CODE_LENGTH = 6

  # Words moved after a comma when item names are canonicalized
  # ("Frozen spinach" -> "Spinach, frozen"). Households can edit their copy.
  DEFAULT_DESCRIPTORS = %w[
    canned dried fresh frozen vegan raw shredded sliced smoked whole
  ].freeze

  def seed_defaults!
    # Create default store
    stores.find_or_create_by!(name: "Grocery Store") do |store|
      store.color = "#4CAF50"
    end

    # Create default categories
    default_category_names.each do |cat_name|
      categories.find_or_create_by!(name: cat_name)
    end

    # Create default descriptors
    DEFAULT_DESCRIPTORS.each do |word|
      descriptors.find_or_create_by!(word: word)
    end
  end

  # Refills an empty descriptor list with the defaults. A household that has
  # any descriptors is left alone. ON CONFLICT DO NOTHING (insert_all's
  # default) makes concurrent calls for the same household safe.
  def ensure_default_descriptors!
    return if descriptors.exists?

    now = Time.current
    descriptors.insert_all(
      DEFAULT_DESCRIPTORS.map { |word| { word: word, created_at: now, updated_at: now } }
    )
  end

  # The household's descriptor words, refilling the defaults first if empty.
  def descriptor_words
    ensure_default_descriptors!
    descriptors.pluck(:word)
  end

  private

  def generate_share_token
    return if share_token.present?
    loop do
      code = Array.new(SHARE_CODE_LENGTH) { SHARE_CODE_ALPHABET.sample }.join
      self.share_token = code
      break unless Household.exists?(share_token: code)
    end
  end

  def default_category_names
    [
      "Produce",
      "Dairy Case",
      "Meat & Seafood",
      "Frozen",
      "Bakery",
      "Snacks",
      "Beverages",
      "Canned Goods",
      "Dry Goods & Pasta",
      "Condiments & Spices",
      "Breakfast",
      "Personal Care",
      "Cleaning Supplies",
      "Other"
    ]
  end
end
