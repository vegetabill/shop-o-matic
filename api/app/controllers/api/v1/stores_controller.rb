module Api
  module V1
    class StoresController < ApplicationController
      before_action :set_store, only: [:update, :destroy]

      # GET /api/v1/households/:household_id/stores
      def index
        stores = current_household.stores.includes(:store_categories).order(:name)
        render json: stores.map { |s| store_json(s) }
      end

      # POST /api/v1/households/:household_id/stores
      def create
        store = current_household.stores.build(store_params)

        if store.save
          render json: store_json(store), status: :created
        else
          render json: { error: "Failed to create store", details: store.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # PUT /api/v1/households/:household_id/stores/:id
      # Optional top-level `category_ids` replaces the store's category order;
      # [] resets it to the default, and leaving it out keeps the current order.
      def update
        category_ids = nil
        if params.key?(:category_ids)
          category_ids = Array(params[:category_ids]).map(&:to_i)
          unknown = category_ids - current_household.categories.where(id: category_ids).pluck(:id)
          if unknown.any? || category_ids.uniq.size != category_ids.size
            return render json: { error: "Failed to update store", details: ["Category ids are invalid"] }, status: :unprocessable_entity
          end
        end

        saved = false
        ActiveRecord::Base.transaction do
          raise ActiveRecord::Rollback unless @store.update(store_params)
          replace_category_order(category_ids) unless category_ids.nil?
          saved = true
        end

        if saved
          render json: store_json(@store.reload)
        else
          render json: { error: "Failed to update store", details: @store.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # DELETE /api/v1/households/:household_id/stores/:id
      def destroy
        @store.destroy!
        render json: { message: "Store deleted successfully" }, status: :ok
      end

      private

      def set_store
        @store = current_household.stores.find(params[:id])
      rescue ActiveRecord::RecordNotFound
        render json: { error: "Store not found" }, status: :not_found
      end

      def store_params
        params.require(:store).permit(:name, :color)
      end

      def replace_category_order(category_ids)
        @store.store_categories.delete_all
        now = Time.current
        rows = category_ids.each_with_index.map do |category_id, position|
          { store_id: @store.id, category_id: category_id, position: position, created_at: now, updated_at: now }
        end
        StoreCategory.insert_all(rows) if rows.any?
      end

      def store_json(store)
        {
          id: store.id,
          name: store.name,
          color: store.color,
          category_ids: store.store_categories.map(&:category_id),
          household_id: store.household_id,
          created_at: store.created_at,
          updated_at: store.updated_at
        }
      end
    end
  end
end
