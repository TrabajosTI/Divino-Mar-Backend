  import axiosInstance from "./axiosInstance";

  export const getTablesRequest = async () => 
    axiosInstance.get("/tables");

  export const createTableRequest = async (tableData) => 
    axiosInstance.post("/tables", tableData);

  export const updateTableStatusRequest = async (id, status) => 
    axiosInstance.patch(`/tables/${id}/status`, { status });

  export const deleteTableRequest = async (id) => 
    axiosInstance.delete(`/tables/${id}`);